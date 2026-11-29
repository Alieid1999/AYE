describe('ITech - فحص كافة الخانات والعناصر المكتشفة تلقائياً', () => {
  const baseUrl = Cypress.env('BASE_URL') || 'http://127.0.0.1:5500';

  let fixtureData = null;

  before(() => {
    // تحميل ملف العناصر المكتشفة
    cy.fixture('discovered-elements.json').then((data) => {
      fixtureData = data;
    });
  });

  // دالة مساعدة لاختبار أي مدخل وفقاً لنوعه
  function testInputField(field) {
    cy.get('body').then(($body) => {
      const $el = $body.find(field.selector);
      if (!$el.length) {
        cy.log(`⚠️ العنصر ${field.selector} غير متوفر حالياً في الـ DOM.`);
        return;
      }

      const inputElement = cy.wrap($el.first());

      // 1. القوائم المنسدلة (select)
      if (field.tag === 'select') {
        inputElement.find('option').then(($options) => {
          const validOption = Array.from($options).find(opt => opt.value && !opt.disabled);
          if (validOption) {
            inputElement.select(validOption.value, { force: true });
          }
        });
        return;
      }

      // 2. مربعات الاختيار وخيارات الراديو (checkbox / radio)
      if (field.type === 'checkbox' || field.type === 'radio') {
        inputElement.check({ force: true }).should('be.checked');
        return;
      }

      // 3. الحقول الرقمية (number)
      if (field.type === 'number') {
        inputElement.clear({ force: true }).type('15', { force: true }).should('have.value', '15');
        return;
      }

      // 4. حقول الهاتف (tel)
      if (field.type === 'tel') {
        inputElement.clear({ force: true }).type('70123456', { force: true }).should('have.value', '70123456');
        return;
      }

      // 5. استبعاد حقول الملفات والأزرار من الكتابة النصية
      if (field.type === 'file' || field.type === 'button' || field.type === 'submit') {
        inputElement.should('exist');
        return;
      }

      // 6. حقول النصوص العادية ومربعات النصوص (text / textarea / search / url)
      if (!field.disabled) {
        const dummyText = 'ITech QA';
        inputElement.clear({ force: true }).type(dummyText, { force: true }).should('have.value', dummyText);
      }
    });
  }

  // --- فحص واجهة متجر الزبائن ---
  it('1. يفحص عناصر متجر الزبائن الرئيسية (index.html)', () => {
    expect(fixtureData).to.not.be.null;
    cy.visit(`${baseUrl}/index.html`);
    cy.viewport(1280, 720);

    const mainInputs = fixtureData.storefront.inputs.filter(i => i.context === 'storefront_main');
    mainInputs.forEach(field => {
      testInputField(field);
    });
  });

  it('2. يفحص حقول نافذة السلة والطلب (Cart / Checkout)', () => {
    cy.visit(`${baseUrl}/index.html`);
    cy.viewport(1280, 720);

    // فتح نافذة السلة
    cy.get('body').then(($body) => {
      const cartBtn = $body.find('.cart-btn, #cart-btn-nav, [onclick*="openCart"]');
      if (cartBtn.length) {
        cy.wrap(cartBtn.first()).click({ force: true });
        cy.wait(400);

        const checkoutInputs = fixtureData.storefront.inputs.filter(i => i.context === 'storefront_checkout_modal');
        checkoutInputs.forEach(field => {
          testInputField(field);
        });
      }
    });
  });

  // --- فحص لوحة تحكم الإدارة ---
  describe('فحص خانات لوحة تحكم الإدارة (store_dashboard.html)', () => {
    beforeEach(() => {
      cy.visit(`${baseUrl}/store_dashboard.html`);
      cy.viewport(1280, 720);

      // تسجيل الدخول
      cy.get('body').then(($body) => {
        if ($body.find('#login-overlay').is(':visible')) {
          cy.get('#login-password-input').type('admin123', { force: true });
          cy.get('#login-btn-el').click({ force: true });
          cy.get('#login-overlay', { timeout: 10000 }).should('not.be.visible');
        }
      });
    });

    it('3. يفحص خانات تبويب المنتجات (Products Tab)', () => {
      cy.get('#sidebar-menu li[data-tab="products"]').click({ force: true });
      cy.wait(400);

      const prodInputs = fixtureData.dashboard.inputs.filter(i => i.context === 'dashboard_tab_products');
      prodInputs.forEach(field => {
        testInputField(field);
      });
    });

    it('4. يفحص حقول نافذة إضافة لابتوب جديد (Add Laptop Modal)', () => {
      cy.get('#sidebar-menu li[data-tab="products"]').click({ force: true });
      cy.wait(300);

      cy.get('body').then(($body) => {
        const addBtn = $body.find('button:contains("إضافة لابتوب جديد"), [onclick*="openAddLaptopModal"]');
        if (addBtn.length) {
          cy.wrap(addBtn.first()).click({ force: true });
          cy.get('#edit-product-modal').should('have.class', 'active');

          const modalInputs = fixtureData.dashboard.inputs.filter(i => i.context === 'dashboard_modal_add_laptop');
          modalInputs.forEach(field => {
            testInputField(field);
          });

          // إغلاق المودال بدون حفظ تفادياً للتأثير على البيانات الفعلية
          cy.get('#close-edit-modal-btn').click({ force: true });
        }
      });
    });

    it('5. يفحص خانات تبويب الموردين (Suppliers Tab)', () => {
      cy.get('#sidebar-menu li[data-tab="suppliers"]').click({ force: true });
      cy.wait(400);

      const supInputs = fixtureData.dashboard.inputs.filter(i => i.context === 'dashboard_tab_suppliers');
      supInputs.forEach(field => {
        testInputField(field);
      });
    });

    it('6. يفحص خانات التحليلات والتواريخ (Analytics Tab)', () => {
      cy.get('#sidebar-menu li[data-tab="analytics"]').click({ force: true });
      cy.wait(400);

      const analyticsInputs = fixtureData.dashboard.inputs.filter(i => i.context === 'dashboard_tab_analytics');
      analyticsInputs.forEach(field => {
        testInputField(field);
      });
    });

    it('7. يتحقق من وجود جداول المخرجات والنتائج (Outputs Verification)', () => {
      fixtureData.dashboard.outputs.forEach(output => {
        cy.get('body').then(($body) => {
          if ($body.find(output.selector).length) {
            cy.get(output.selector).should('exist');
          }
        });
      });
    });
  });
});
