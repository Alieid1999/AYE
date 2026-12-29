describe('Websites & Installments Admin Module QA', () => {
  beforeEach(() => {
    // Clear localStorage mock data so each test run is deterministic
    cy.visit('http://127.0.0.1:5500/store_dashboard.html', {
      onBeforeLoad(win) {
        win.localStorage.removeItem('mock_websites');
        win.localStorage.removeItem('mock_website_pricing');
        win.localStorage.setItem('store_lang', 'en');
      }
    });

    // Admin login
    cy.get('#login-overlay', { timeout: 10000 }).should('be.visible');
    cy.get('#login-password-input').type('admin123', { force: true });
    cy.get('#login-btn-el').click({ force: true });
    cy.get('#login-overlay', { timeout: 10000 }).should('not.be.visible');

    // Navigate to Websites tab
    cy.get('li[data-tab="websites"]').click({ force: true });
    cy.get('#tab-websites').should('have.class', 'active');
  });

  it('1. Customizes Pricing Settings and applies defaults + cash discount', () => {
    cy.get('#btn-open-web-pricing').click();
    cy.get('#website-pricing-modal').should('have.class', 'active');

    cy.get('#wprice-ecommerce').clear().type('400');
    cy.get('#wprice-corporate').clear().type('250');
    cy.get('#wprice-maintenance').clear().type('25');
    cy.get('#wprice-months').clear().type('4');
    cy.get('#wprice-cash-discount').clear().type('10');

    cy.get('#btn-save-web-pricing').click();
    cy.get('#website-pricing-modal').should('not.have.class', 'active');

    // Open Add Website Project modal -> should auto-load configured defaults
    cy.get('#btn-open-add-website').click();
    cy.get('#website-modal').should('have.class', 'active');
    cy.get('#web-total-amount').should('have.value', '400');
    cy.get('#web-months').should('have.value', '4');
    cy.get('#web-maintenance-fee').should('have.value', '25');
    cy.get('#web-calc-monthly').should('contain', '$100.00');

    // Switch to Cash and apply 10% cash discount -> $400 -> $360
    cy.get('#web-payment-type').select('cash');
    cy.get('#btn-apply-cash-discount').should('be.visible').click();
    cy.get('#web-total-amount').should('have.value', '360');

    // Fill required fields and mark paid in full
    cy.get('#web-client-name').type('Tarek Haddad');
    cy.get('#web-client-phone').type('70555111');
    cy.get('#web-name').type('Haddad Electronics Store');
    cy.get('#web-domain').type('haddadstore.com');
    cy.contains('#website-modal button', 'Full').click();
    cy.get('#web-paid-amount').should('have.value', '360');
    cy.get('#web-calc-remaining').should('contain', '$0.00');

    cy.get('#btn-save-website').click();
    cy.get('#website-modal').should('not.have.class', 'active');

    // Verify table row and stats
    cy.get('#websites-table-body').should('contain', 'Tarek Haddad');
    cy.get('#websites-table-body').should('contain', 'Haddad Electronics Store');
    cy.get('#websites-table-body').should('contain', '100%');
    cy.get('#stat-web-total').should('have.text', '1');
    cy.get('#stat-web-value').should('have.text', '$360.00');
    cy.get('#stat-web-paid').should('have.text', '$360.00');
    cy.get('#stat-web-remaining').should('have.text', '$0.00');
    cy.get('#stat-web-maintenance').should('contain', '$25.00');
  });

  it('2. Logs a Quick Request without price, converts to installment plan, records & deletes payments, checks WhatsApp, archives & deletes', () => {
    // Stub window.open & window.confirm
    cy.window().then((win) => {
      cy.stub(win, 'open').as('windowOpen');
      cy.stub(win, 'confirm').returns(true);
    });

    // Step A: Quick Request without fixed price
    cy.get('#btn-open-quick-web-req').click();
    cy.get('#website-quick-request-modal').should('have.class', 'active');

    cy.get('#qweb-client-name').type('Rami Mansour');
    cy.get('#qweb-client-phone').type('71888222');
    cy.get('#qweb-type').select('corporate');
    cy.get('#qweb-name').type('Mansour Logistics');
    cy.get('#qweb-details').type('Bilingual company profile with quote form');
    cy.get('#btn-save-quick-request').click();

    cy.get('#website-quick-request-modal').should('not.have.class', 'active');
    cy.get('#websites-table-body').should('contain', 'Rami Mansour');
    cy.get('#websites-table-body').should('contain', 'Pending Quote');
    cy.get('#websites-table-body').should('contain', 'New Request');
    cy.get('#stat-web-requests-sub').should('be.visible').and('contain', '1 pending quote');

    // Step B: Convert request into priced installment project
    cy.contains('#websites-table-body button', 'Set Price & Plan').click();
    cy.get('#website-modal').should('have.class', 'active');
    cy.get('#web-payment-type').select('installment');
    cy.get('#web-status').should('have.value', 'in_dev');
    cy.get('#web-total-amount').clear().type('600');
    cy.get('#web-months').clear().type('6');
    cy.get('#web-paid-amount').clear().type('100');
    cy.get('#web-maintenance-fee').clear().type('20');
    cy.get('#web-maintenance-status').select('active');
    cy.get('#web-calc-remaining').should('contain', '$500.00');
    cy.get('#web-calc-monthly').should('contain', '$100.00');
    cy.get('#btn-save-website').click();

    cy.get('#websites-table-body').should('contain', '$600.00');
    cy.get('#stat-web-value').should('have.text', '$600.00');
    cy.get('#stat-web-paid').should('have.text', '$100.00');
    cy.get('#stat-web-remaining').should('have.text', '$500.00');

    // Step C: Record Installment Payment ($100)
    cy.get('#websites-table-body button[title="Record Payment & History"]').first().click();
    cy.get('#website-payment-modal').should('have.class', 'active');
    cy.get('#pay-type').select('installment');
    cy.get('#pay-amount').should('have.value', '100');
    cy.get('#pay-note').type('Month 2 transfer');
    cy.get('#btn-confirm-website-payment').click();

    cy.get('#stat-web-paid').should('have.text', '$200.00');
    cy.get('#stat-web-remaining').should('have.text', '$400.00');

    // Step D: Record Maintenance Payment ($20) -> should NOT reduce contract remaining balance ($400)
    cy.get('#websites-table-body button[title="Record Payment & History"]').first().click();
    cy.get('#pay-type').select('maintenance');
    cy.get('#pay-amount').should('have.value', '20');
    cy.get('#pay-note').type('January hosting & support');
    cy.get('#btn-confirm-website-payment').click();

    cy.get('#stat-web-paid').should('have.text', '$200.00');
    cy.get('#stat-web-remaining').should('have.text', '$400.00');

    // Step E: Inspect Payment History & Delete the $100 installment payment
    cy.get('#websites-table-body button[title="Record Payment & History"]').first().click();
    cy.get('#pay-modal-history-list .web-payment-history-item').should('have.length', 2);
    cy.get('#pay-modal-history-list .web-payment-history-item').first().find('button.delete').click();
    cy.get('#pay-modal-history-list .web-payment-history-item').should('have.length', 1);
    cy.get('#pay-modal-paid').should('have.text', '$100.00');
    cy.get('#pay-modal-remaining').should('have.text', '$500.00');
    cy.get('#website-payment-modal .close-modal').click();

    // Step F: WhatsApp statement trigger
    cy.get('#websites-table-body button[title="WhatsApp Statement / Follow-up"]').first().click();
    cy.get('@windowOpen').should('have.been.calledOnce');
    cy.get('@windowOpen').its('firstCall.args.0').should('include', 'https://wa.me/96171888222?text=');
    cy.get('@windowOpen').its('firstCall.args.0').should('include', encodeURIComponent('Mansour Logistics'));

    // Step G: Language toggle AR <-> EN inside Websites tab
    cy.get('#lang-toggle-btn').click();
    cy.get('html').should('have.attr', 'dir', 'rtl');
    cy.get('#tab-title').should('contain', 'المواقع والتقسيط');
    cy.get('#websites-table-body').should('contain', 'تقسيط');
    cy.get('#lang-toggle-btn').click();
    cy.get('html').should('have.attr', 'dir', 'ltr');

    // Step H: Archive, verify filter, Restore, and Permanent Delete
    cy.get('#websites-table-body button[title="Archive"]').first().click();
    cy.get('#websites-table-body').should('contain', 'No matching website projects');
    cy.get('#stat-web-total').should('have.text', '0');

    cy.get('#website-archive-filter').select('archived');
    cy.get('#websites-table-body').should('contain', 'Mansour Logistics');
    cy.get('#websites-table-body button[title="Restore"]').first().click();

    cy.get('#website-archive-filter').select('active');
    cy.get('#websites-table-body').should('contain', 'Mansour Logistics');
    cy.get('#stat-web-total').should('have.text', '1');

    // Delete permanently
    cy.get('#websites-table-body button[title="Delete"]').first().click();
    cy.get('#stat-web-total').should('have.text', '0');
  });
});
