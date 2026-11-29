describe('ITech - استكشاف وجمع عناصر الموقع تلقائياً (Element Discovery)', () => {
  const baseUrl = Cypress.env('BASE_URL') || 'http://127.0.0.1:5500';
  
  const discoveredData = {
    generatedAt: new Date().toISOString(),
    system: 'ITech',
    storefront: {
      inputs: [],
      buttons: [],
      outputs: []
    },
    dashboard: {
      inputs: [],
      buttons: [],
      outputs: []
    }
  };

  // دالة مساعدة لجمع العناصر النشطة داخل نطاق أو صفحة معينة
  function harvestElements(contextName, targetArray) {
    cy.document().then((doc) => {
      // 1. جمع كل حقول الإدخال والاختيار
      const formFields = Array.from(doc.querySelectorAll('input, select, textarea'))
        .filter((el) => {
          // استبعاد الحقول المخفية نهائياً بنوع hidden
          if (el.type === 'hidden') return false;
          // التأكد من أن العنصر أو حاويته ليس display: none
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        })
        .map((el, idx) => {
          let selector = '';
          if (el.id) {
            selector = `#${el.id}`;
          } else if (el.name) {
            selector = `[name="${el.name}"]`;
          } else if (el.getAttribute('data-i18n-placeholder')) {
            selector = `[data-i18n-placeholder="${el.getAttribute('data-i18n-placeholder')}"]`;
          } else {
            selector = `${el.tagName.toLowerCase()}:nth-of-type(${idx + 1})`;
          }

          return {
            context: contextName,
            id: el.id || el.name || `${contextName}_input_${idx}`,
            tag: el.tagName.toLowerCase(),
            type: el.type || 'text',
            selector: selector,
            name: el.name || '',
            placeholder: el.placeholder || '',
            required: el.required || false,
            disabled: el.disabled || false
          };
        });

      // 2. جمع الأزرار التفاعلية
      const buttons = Array.from(doc.querySelectorAll('button, [role="button"], .btn-submit, .submit-order-btn'))
        .filter((el) => {
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        })
        .map((el, idx) => {
          let selector = '';
          if (el.id) {
            selector = `#${el.id}`;
          } else if (el.className && typeof el.className === 'string') {
            const firstClass = el.className.trim().split(/\s+/)[0];
            selector = firstClass ? `.${firstClass}` : `button:nth-of-type(${idx + 1})`;
          } else {
            selector = `button:nth-of-type(${idx + 1})`;
          }

          return {
            context: contextName,
            id: el.id || `${contextName}_btn_${idx}`,
            text: (el.innerText || el.textContent || '').trim().slice(0, 30),
            selector: selector
          };
        });

      // 3. جمع المخرجات والجداول ومناطق النتائج
      const outputs = Array.from(doc.querySelectorAll('table, tbody, [id*="total"], [id*="stats"], [id*="revenue"], #sales-chart, .cart-counter'))
        .filter((el) => {
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        })
        .map((el, idx) => ({
          context: contextName,
          id: el.id || `${contextName}_output_${idx}`,
          selector: el.id ? `#${el.id}` : el.tagName.toLowerCase(),
          tag: el.tagName.toLowerCase()
        }));

      // دمج وتفادي التكرار
      formFields.forEach(item => {
        if (!targetArray.inputs.some(existing => existing.selector === item.selector)) {
          targetArray.inputs.push(item);
        }
      });
      buttons.forEach(item => {
        if (!targetArray.buttons.some(existing => existing.selector === item.selector)) {
          targetArray.buttons.push(item);
        }
      });
      outputs.forEach(item => {
        if (!targetArray.outputs.some(existing => existing.selector === item.selector)) {
          targetArray.outputs.push(item);
        }
      });
    });
  }

  it('1. يستكشف عناصر واجهة متجر الزبائن (index.html)', () => {
    cy.visit(`${baseUrl}/index.html`);
    cy.viewport(1280, 720);

    // التقاط العناصر العامة الظاهرة (شريط البحث، الفلاتر، أزرار اللغة والمظهر)
    harvestElements('storefront_main', discoveredData.storefront);

    // فتح سلة الشراء ومحاذاة نافذة إتمام الطلب (Checkout)
    cy.get('body').then(($body) => {
      const cartBtn = $body.find('.cart-btn, #cart-btn-nav, [onclick*="openCart"]');
      if (cartBtn.length) {
        cy.wrap(cartBtn.first()).click({ force: true });
        cy.wait(500);
        // التقاط حقول سلة الشراء وإتمام الطلب (الاسم، الهاتف، العنوان)
        harvestElements('storefront_checkout_modal', discoveredData.storefront);
        
        // إغلاق نافذة السلة
        const closeBtn = $body.find('#close-modal-btn, .close-modal');
        if (closeBtn.length) {
          cy.wrap(closeBtn.first()).click({ force: true });
        }
      }
    });
  });

  it('2. يستكشف عناصر لوحة تحكم الإدارة (store_dashboard.html)', () => {
    cy.visit(`${baseUrl}/store_dashboard.html`);
    cy.viewport(1280, 720);

    // 1. التقاط عناصر شاشة تسجيل الدخول
    harvestElements('dashboard_login', discoveredData.dashboard);

    // تسجيل الدخول لتخطي الغطاء
    cy.get('body').then(($body) => {
      if ($body.find('#login-overlay').is(':visible')) {
        cy.get('#login-password-input').type('admin123', { force: true });
        cy.get('#login-btn-el').click({ force: true });
        cy.get('#login-overlay', { timeout: 10000 }).should('not.be.visible');
      }
    });

    // 2. فحص تبويب المنتجات (Products) وفتح نافذة الإضافة
    cy.get('#sidebar-menu li[data-tab="products"]').click({ force: true });
    cy.wait(400);
    harvestElements('dashboard_tab_products', discoveredData.dashboard);

    // فتح نافذة إضافة لابتوب جديد
    cy.get('body').then(($body) => {
      const addBtn = $body.find('button:contains("إضافة لابتوب جديد"), [onclick*="openAddLaptopModal"]');
      if (addBtn.length) {
        cy.wrap(addBtn.first()).click({ force: true });
        cy.wait(400);
        harvestElements('dashboard_modal_add_laptop', discoveredData.dashboard);
        
        // إغلاق نافذة الإضافة
        cy.get('#close-edit-modal-btn').click({ force: true });
      }
    });

    // 3. فحص تبويب الطلبات (Orders)
    cy.get('#sidebar-menu li[data-tab="orders"]').click({ force: true });
    cy.wait(400);
    harvestElements('dashboard_tab_orders', discoveredData.dashboard);

    // 4. فحص تبويب التحليلات (Analytics)
    cy.get('#sidebar-menu li[data-tab="analytics"]').click({ force: true });
    cy.wait(400);
    harvestElements('dashboard_tab_analytics', discoveredData.dashboard);

    // 5. فحص تبويب الموردين (Suppliers)
    cy.get('#sidebar-menu li[data-tab="suppliers"]').click({ force: true });
    cy.wait(400);
    harvestElements('dashboard_tab_suppliers', discoveredData.dashboard);

    // 6. فحص تبويب الإعدادات (Settings)
    cy.get('#sidebar-menu li[data-tab="settings"]').click({ force: true });
    cy.wait(400);
    harvestElements('dashboard_tab_settings', discoveredData.dashboard);
  });

  after(() => {
    // حفظ كامل العناصر المكتشفة في ملف الـ Fixture
    cy.writeFile('cypress/fixtures/discovered-elements.json', discoveredData);
    cy.log('✅ تم حفظ جميع العناصر المكتشفة بنجاح في cypress/fixtures/discovered-elements.json');
  });
});
