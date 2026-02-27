/**
 * ShopNova – Smart Retail Control System
 * Professional implementation using Object-Oriented patterns and best practices.
 */

class ShopManager {
    constructor() {
        this.TAX_RATE = 0.03; // 3% tax rate

        // Initialize state from local storage or defaults
        this.products = JSON.parse(localStorage.getItem('smartshop_products')) || [];
        this.income = Number(localStorage.getItem('smartshop_income')) || 0;
        this.expenses = Number(localStorage.getItem('smartshop_expenses')) || 0;
        this.transactions = JSON.parse(localStorage.getItem('smartshop_transactions')) || [];
        this.lastReceipt = "";

        // Ensure state sanity (handle corrupted localStorage data)
        if (!Array.isArray(this.products)) this.products = [];
        if (isNaN(this.income)) this.income = 0;
        if (isNaN(this.expenses)) this.expenses = 0;

        // Auto-increment ID counter based on existing products
        this.nextProductId = this.products.length > 0
            ? Math.max(...this.products.map(p => p.id || 0)) + 1
            : 1;

        this.cacheDOM();
        this.bindEvents();

        // Initial Sales Row Allocation
        this.addSaleRow();

        // Initial Render
        this.render();
    }

    cacheDOM() {
        // Forms
        this.addForm = document.getElementById('addProductForm');
        this.sellForm = document.getElementById('sellProductForm');
        this.expenseForm = document.getElementById('addExpenseForm');

        // Inputs
        this.productName = document.getElementById('productName');
        this.productPrice = document.getElementById('productPrice');
        this.productQty = document.getElementById('productQty');
        this.saleRowsContainer = document.getElementById('saleRowsContainer');
        this.addSaleRowBtn = document.getElementById('addSaleRowBtn');
        this.expenseDesc = document.getElementById('expenseDesc');
        this.expenseAmount = document.getElementById('expenseAmount');

        // Dashboard
        this.incomeVal = document.getElementById('incomeVal');
        this.expensesVal = document.getElementById('expensesVal');
        this.taxVal = document.getElementById('taxVal');
        this.profitVal = document.getElementById('profitVal');

        this.incomeCard = document.getElementById('incomeCard');
        this.expensesCard = document.getElementById('expensesCard');
        this.taxCard = document.getElementById('taxCard');
        this.profitCard = document.getElementById('profitCard');

        // Table & Empty State
        this.productTableBody = document.getElementById('productTableBody');
        this.emptyInventoryMsg = document.getElementById('emptyInventoryMsg');
        this.searchInventory = document.getElementById('searchInventory');
        this.filterInventory = document.getElementById('filterInventory');

        this.customerNameInput = document.getElementById('customerName');

        // Buttons & Modals
        this.printBtn = document.getElementById('printBtn');
        this.viewHistoryBtn = document.getElementById('viewHistoryBtn');
        this.receiptModal = document.getElementById('receiptModal');
        this.closeModalBtn = document.getElementById('closeModalBtn');
        this.receiptContent = document.getElementById('receiptContent');
        this.printReceiptBtn = document.getElementById('printReceiptBtn');

        this.historyModal = document.getElementById('historyModal');
        this.closeHistoryBtn = document.getElementById('closeHistoryBtn');
        this.searchHistory = document.getElementById('searchHistory');
        this.historyContent = document.getElementById('historyContent');
        this.historyTitle = document.getElementById('historyTitle');
        this.filterHistory = document.getElementById('filterHistory');
        this.toastContainer = document.getElementById('toastContainer');
    }

    bindEvents() {
        // Form submissions
        this.addForm.addEventListener('submit', (e) => this.handleAddProduct(e));
        this.sellForm.addEventListener('submit', (e) => this.handleSellProduct(e));
        this.expenseForm.addEventListener('submit', (e) => this.handleAddExpense(e));

        if (this.searchInventory) {
            this.searchInventory.addEventListener('input', () => this.renderProductTable());
        }
        if (this.filterInventory) {
            this.filterInventory.addEventListener('change', () => this.renderProductTable());
        }

        // Dynamic Sales
        if (this.addSaleRowBtn) {
            this.addSaleRowBtn.addEventListener('click', () => {
                this.addSaleRow();
                this.updateSaleDropdowns();
            });
        }
        if (this.saleRowsContainer) {
            this.saleRowsContainer.addEventListener('change', (e) => {
                this.handleSaleRowChange(e);
                this.updateSaleDropdowns();
            });
            this.saleRowsContainer.addEventListener('input', (e) => {
                this.handleSaleRowChange(e);
                if (e.target.classList.contains('sale-qty-input')) {
                    this.updateSaleDropdowns();
                }
            });
        }

        if (this.searchHistory) {
            this.searchHistory.addEventListener('input', () => this.showHistory(this.currentHistoryType));
        }
        if (this.filterHistory) {
            this.filterHistory.addEventListener('change', (e) => {
                this.showHistory(e.target.value);
            });
        }

        // Printing & Modal logic
        this.printBtn.addEventListener('click', () => {
            if (this.lastReceipt) {
                this.showReceipt(this.lastReceipt);
            } else {
                this.showToast('No transactions have been made yet to print a receipt.', 'warning');
            }
        });
        this.closeModalBtn.addEventListener('click', () => this.closeReceiptModal());
        this.closeHistoryBtn.addEventListener('click', () => this.closeHistoryModal());
        this.printReceiptBtn.addEventListener('click', () => window.print());

        // History element listeners
        if (this.viewHistoryBtn) {
            this.viewHistoryBtn.addEventListener('click', () => this.showHistory('profit'));
        }
        this.incomeCard.addEventListener('click', () => this.showHistory('income'));
        this.expensesCard.addEventListener('click', () => this.showHistory('expense'));
        this.taxCard.addEventListener('click', () => this.showHistory('tax'));
        this.profitCard.addEventListener('click', () => this.showHistory('profit'));

        // Close modal on outside click
        window.addEventListener('click', (e) => {
            if (e.target === this.receiptModal) {
                this.closeReceiptModal();
            }
            if (e.target === this.historyModal) {
                this.closeHistoryModal();
            }
        });
    }

    saveState() {
        try {
            localStorage.setItem('smartshop_products', JSON.stringify(this.products));
            localStorage.setItem('smartshop_income', this.income.toString());
            localStorage.setItem('smartshop_expenses', this.expenses.toString());
            localStorage.setItem('smartshop_transactions', JSON.stringify(this.transactions));
        } catch (e) {
            console.error('Failed to save to localStorage', e);
        }
    }

    // Handlers
    handleAddProduct(e) {
        e.preventDefault();

        const name = this.sanitizeInput(this.productName.value);
        const price = parseFloat(this.productPrice.value);
        const qty = parseInt(this.productQty.value, 10);

        if (!name || price < 0 || qty < 1) {
            this.showToast('Please provide valid product details.', 'error');
            return;
        }

        // Check if product already exists (case-insensitive)
        const existingProduct = this.products.find(p => p.name.toLowerCase() === name.toLowerCase());
        let addedProductId = null;
        if (existingProduct) {
            existingProduct.qty += qty;
            existingProduct.price = price;
            addedProductId = existingProduct.id;
        } else {
            addedProductId = this.nextProductId;
            this.products.push({
                id: this.nextProductId++,
                name,
                price,
                qty
            });
        }

        this.saveState();
        this.render();
        this.addForm.reset();
        this.productName.focus();
    }

    addSaleRow(prefillProductId = null, prefillQty = 1) {
        if (!this.saleRowsContainer) return;

        // Optionally, check if the last row is completely empty. If empty, use it instead of spawning a new one.
        const rows = this.saleRowsContainer.querySelectorAll('.sale-row');
        if (prefillProductId && rows.length > 0) {
            const lastRow = rows[rows.length - 1];
            const select = lastRow.querySelector('.sale-product-select');
            const qtyInput = lastRow.querySelector('.sale-qty-input');
            if (!select.value && (!qtyInput.value || qtyInput.value === "")) {
                this.populateSaleDropdown(select);
                select.value = String(prefillProductId);
                qtyInput.value = prefillQty;
                this.updateSaleDropdowns();
                // Spawn next empty slot since this one is now effectively filled
                this.addSaleRow();
                return;
            }
        }

        const row = document.createElement('div');
        row.className = 'form-row sale-row';
        row.style.marginBottom = '1rem';
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.gap = '0.5rem';

        row.innerHTML = `
            <div style="flex: 2; margin-bottom: 0;">
                <select class="sale-product-select" style="margin-bottom: 0;">
                    <option value="" disabled selected>Select a product...</option>
                </select>
            </div>
            <div style="flex: 1; margin-bottom: 0;">
                <input type="number" class="sale-qty-input" min="1" placeholder="Qty" style="margin-bottom: 0;">
            </div>
            <button type="button" class="btn remove-sale-row" title="Remove Item" style="background-color: #fee2e2; color: #dc2626; border: 1px solid #fca5a5; padding: 0.5rem; margin-bottom: 0; margin-top: 0; line-height: 1; font-weight: bold; font-size: 1.1em;">&times;</button>
        `;

        // Removal logic
        row.querySelector('.remove-sale-row').addEventListener('click', () => {
            if (this.saleRowsContainer.children.length > 1) {
                row.remove();
                this.updateSaleDropdowns();
            }
        });

        this.saleRowsContainer.appendChild(row);

        const newSelect = row.querySelector('.sale-product-select');
        this.populateSaleDropdown(newSelect);

        if (prefillProductId) {
            newSelect.value = String(prefillProductId);
            row.querySelector('.sale-qty-input').value = prefillQty;
            this.addSaleRow(); // spawn the next empty slot visually
        }

        this.updateSaleDropdowns();
    }

    handleSaleRowChange(e) {
        if (e.target.classList.contains('sale-qty-input') || e.target.classList.contains('sale-product-select')) {
            const row = e.target.closest('.sale-row');
            if (!row) return;

            const select = row.querySelector('.sale-product-select');
            const qty = row.querySelector('.sale-qty-input');

            // If user filled this row and it's currently the last row, dynamically spawn the next slot! 
            if (select.value && qty.value && row === this.saleRowsContainer.lastElementChild) {
                this.addSaleRow();
            }
        }
    }

    handleSellProduct(e) {
        e.preventDefault();

        const customerName = this.customerNameInput ? this.sanitizeInput(this.customerNameInput.value) : '';

        const rows = Array.from(this.saleRowsContainer.querySelectorAll('.sale-row'));
        const itemsToSell = [];

        // Validation & aggregation pass
        for (const row of rows) {
            const select = row.querySelector('.sale-product-select');
            const qtyInput = row.querySelector('.sale-qty-input');

            const productId = Number(select.value);
            const qty = parseInt(qtyInput.value, 10);

            if (productId && qty > 0) {
                const product = this.products.find(p => p.id === productId);
                if (!product) continue;

                const existingItem = itemsToSell.find(item => item.product.id === productId);
                if (existingItem) {
                    existingItem.qty += qty;
                } else {
                    itemsToSell.push({ product, qty });
                }
            }
        }

        if (itemsToSell.length === 0) {
            this.showToast("Please select at least one product with a valid quantity.", 'warning');
            return;
        }

        // Stock check pass
        for (const item of itemsToSell) {
            if (item.product.qty < item.qty) {
                this.showToast(`Insufficient stock for ${item.product.name}! Only ${item.product.qty} left.`, 'error');
                return;
            }
        }

        let totalOriginalSubtotal = 0;
        let receiptItemsHtml = `
            <table style="width: 100%; border-collapse: collapse; margin-top: 2px; margin-bottom: 2px; text-align: left; font-size: 0.65rem;">
                <thead>
                    <tr style="border-bottom: 1px dashed #000; margin-bottom: 1px;">
                        <th style="padding: 0;">Item</th>
                        <th style="padding: 0; text-align: center;">Qty</th>
                        <th style="padding: 0; text-align: right;">Price</th>
                        <th style="padding: 0; text-align: right;">Total</th>
                    </tr>
                </thead>
                <tbody>
        `;

        const saveItems = [];

        for (const item of itemsToSell) {
            const itemOriginalSubtotal = item.product.price * item.qty;
            totalOriginalSubtotal += itemOriginalSubtotal;

            receiptItemsHtml += `
                <tr>
                    <td style="padding: 0; line-height: 1;">${this.escapeHTML(item.product.name)}</td>
                    <td style="padding: 0; text-align: center; line-height: 1;">${item.qty}</td>
                    <td style="padding: 0; text-align: right; line-height: 1;">₹${this.formatCurrency(item.product.price)}</td>
                    <td style="padding: 0; text-align: right; font-weight: bold; line-height: 1;">₹${this.formatCurrency(itemOriginalSubtotal)}</td>
                </tr>
            `;

            item.product.qty -= item.qty;
            saveItems.push({ id: item.product.id, name: item.product.name, qty: item.qty, price: item.product.price });
        }

        receiptItemsHtml += `</tbody></table>`;

        const discountRate = 0.01; // 1% discount
        const discountAmount = totalOriginalSubtotal * discountRate;
        const subtotal = totalOriginalSubtotal - discountAmount;
        const taxAmount = subtotal * this.TAX_RATE;
        const totalAmount = subtotal + taxAmount;

        this.income += subtotal;

        let itemDesc = itemsToSell.map(i => `${i.product.name} (x${i.qty})`).join(', ');

        const transactionId = Date.now().toString();
        this.transactions.push({
            id: transactionId,
            type: 'income',
            customer: customerName,
            desc: `Sold to ${customerName || 'Guest'}: ${itemDesc}`,
            amount: subtotal,
            tax: taxAmount,
            date: new Date().toISOString(),
            items: saveItems
        });

        // Generate Receipt
        const date = new Date().toLocaleString();
        const receiptNo = Math.floor(Math.random() * 100000).toString().padStart(6, '0');

        let customerLine = customerName ? `<div style="font-size: 0.85rem; margin-bottom: 5px; line-height: 1.2;"><strong>Customer:</strong> ${this.escapeHTML(customerName)}</div>` : "";

        this.lastReceipt = `
<div style="font-family: inherit; max-width: 250px; margin: 0 auto; color: #111827; line-height: 1.2; padding: 0;">
    <div style="text-align: center; border-bottom: 1px dashed #e5e7eb; padding-bottom: 3px; margin-bottom: 5px;">
        <h2 style="margin: 0; font-size: 0.85rem; color: #4338ca;">SHOPNOVA – SMART RETAIL CONTROL SYSTEM</h2>
        <div style="font-size: 0.60rem; color: #6b7280;">Sales Invoice / Receipt</div>
    </div>
    
    ${customerLine}
    <div style="display: flex; justify-content: space-between; font-size: 0.60rem;">
        <span><strong>Date:</strong></span>
        <span>${date}</span>
    </div>
    <div style="display: flex; justify-content: space-between; font-size: 0.60rem;">
        <span><strong>Voucher:</strong></span>
        <span>#${receiptNo}</span>
    </div>

    ${receiptItemsHtml}
    
    <div style="border-top: 1px dashed #000; padding-top: 1px; font-size: 0.70rem;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 0;">
            <span>Subtotal:</span>
            <span>₹${totalOriginalSubtotal.toFixed(2)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; color: #d32f2f; margin-bottom: 0;">
            <span>Disc(1%):</span>
            <span>-₹${discountAmount.toFixed(2)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 1px;">
            <span>Tax(3%):</span>
            <span>₹${taxAmount.toFixed(2)}</span>
        </div>
        
        <div style="display: flex; justify-content: space-between; margin-top: 1px; padding-top: 1px; font-weight: bold; font-size: 0.85rem; border-top: 1px dashed #000;">
            <span>TOTAL:</span>
            <span>₹${totalAmount.toFixed(2)}</span>
        </div>
    </div>
    
    <div style="text-align: center; margin-top: 5px; font-size: 0.65rem; font-weight: bold; border-top: 1px dashed #000; padding-top: 2px;">
        Thank You!
    </div>
</div>
        `;

        this.saveState();
        this.render();

        // Reset dynamic forms
        this.saleRowsContainer.innerHTML = '';
        if (this.customerNameInput) this.customerNameInput.value = '';
        this.addSaleRow();

        // Prepare receipt content and show the modal overlay!
        this.receiptContent.innerHTML = this.lastReceipt;
        this.showReceipt(this.lastReceipt);
        this.showToast('Sale Completed Successfully!', 'success');
    }

    handleAddExpense(e) {
        e.preventDefault();

        const amount = parseFloat(this.expenseAmount.value);
        const desc = this.sanitizeInput(this.expenseDesc.value);

        if (amount <= 0 || !desc) {
            this.showToast('Please provide valid expense details.', 'error');
            return;
        }

        this.expenses += amount;

        this.transactions.push({
            type: 'expense',
            desc: desc,
            amount: amount,
            date: new Date().toISOString()
        });

        this.saveState();
        this.render();
        this.expenseForm.reset();
        this.expenseDesc.focus();
    }

    deleteProduct(id) {
        if (confirm('Are you sure you want to remove this product from inventory?')) {
            this.products = this.products.filter(p => p.id !== id);
            this.saveState();
            this.render();
        }
    }

    // Render operations
    render() {
        this.updateDashboard();
        this.renderProductTable();
        this.updateSaleDropdowns();
    }

    updateDashboard() {
        // Compute dynamically from all recorded transactions to ensure absolute accuracy
        this.income = this.transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + (t.amount || 0), 0);
        this.expenses = this.transactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + (t.amount || 0), 0);
        const taxCollected = this.transactions.filter(t => t.type === 'income').reduce((sum, t) => sum + (t.tax || 0), 0);
        const netProfit = this.income - this.expenses;

        this.incomeVal.textContent = this.formatCurrency(this.income);
        this.expensesVal.textContent = this.formatCurrency(this.expenses);
        this.taxVal.textContent = this.formatCurrency(taxCollected);
        this.profitVal.textContent = this.formatCurrency(netProfit);

        // Dynamic color coding for profit
        const profitColorClass = netProfit < 0 ? 'text-danger' : 'text-success';
        this.profitVal.parentElement.className = `stat-value ${profitColorClass}`;
    }

    renderProductTable() {
        this.productTableBody.innerHTML = '';

        const searchTerm = this.searchInventory ? this.sanitizeInput(this.searchInventory.value.toLowerCase()) : '';
        const filterVal = this.filterInventory ? this.filterInventory.value : 'all';

        const filteredProducts = this.products.filter(p => {
            const matchesSearch = p.name.toLowerCase().includes(searchTerm);
            let matchesFilter = true;
            if (filterVal === 'instock') matchesFilter = p.qty > 0;
            else if (filterVal === 'lowstock') matchesFilter = p.qty <= 5;
            else if (filterVal === 'outstock') matchesFilter = p.qty === 0;

            return matchesSearch && matchesFilter;
        });

        if (filteredProducts.length === 0) {
            this.emptyInventoryMsg.classList.add('active');
            this.productTableBody.parentElement.style.display = 'none';

            // Custom msg if searching
            if (searchTerm && this.products.length > 0) {
                this.emptyInventoryMsg.querySelector('p').innerHTML = 'No products match your search.<br>Try a different keyword!';
            } else {
                this.emptyInventoryMsg.querySelector('p').innerHTML = 'No products in inventory yet.<br>Add some to get started!';
            }
            return;
        }

        this.emptyInventoryMsg.classList.remove('active');
        this.productTableBody.parentElement.style.display = 'table';

        filteredProducts.forEach(p => {
            const tr = document.createElement('tr');

            // Highlight low stock dynamically
            let stockClasses = '';
            if (p.qty === 0) {
                stockClasses = 'text-danger font-bold';
            } else if (p.qty <= 5) {
                stockClasses = 'text-warning font-bold';
            }

            const totalValue = p.price * p.qty;

            tr.innerHTML = `
                <td><strong>${this.escapeHTML(p.name)}</strong></td>
                <td class="text-right">₹${this.formatCurrency(p.price)}</td>
                <td class="text-right ${stockClasses}">${p.qty}</td>
                <td class="text-right">₹${this.formatCurrency(totalValue)}</td>
                <td class="text-center">
                    <button class="btn btn-sm btn-outline text-danger delete-btn" data-id="${p.id}" title="Remove Product">
                        🗑️ Remove
                    </button>
                </td>
            `;
            this.productTableBody.appendChild(tr);
        });

        // Delegate delete events using specific classes
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = Number(e.currentTarget.getAttribute('data-id'));
                this.deleteProduct(id);
            });
        });
    }

    getCartQuantities() {
        const cart = {};
        if (!this.saleRowsContainer) return cart;
        const rows = this.saleRowsContainer.querySelectorAll('.sale-row');
        rows.forEach(row => {
            const select = row.querySelector('.sale-product-select');
            const qtyInput = row.querySelector('.sale-qty-input');
            const pid = Number(select.value);
            const qty = parseInt(qtyInput.value, 10) || 0;
            if (pid && qty > 0) {
                cart[pid] = (cart[pid] || 0) + qty;
            }
        });
        return cart;
    }

    populateSaleDropdown(select) {
        if (!select) return;
        const currentValue = select.value;
        select.innerHTML = '<option value="" disabled selected>Select a product...</option>';

        this.products.forEach(p => {
            const option = document.createElement('option');
            option.value = String(p.id);
            option.textContent = `${p.name} (₹${this.formatCurrency(p.price)} - ${p.qty} left)`;
            if (p.qty <= 0) option.disabled = true;
            select.appendChild(option);
        });

        if (this.products.length === 0) {
            const option = document.createElement('option');
            option.value = "";
            option.disabled = true;
            option.textContent = "No stock available";
            select.appendChild(option);
        } else if (currentValue) {
            // Restore previous choice if valid
            select.value = currentValue;
        }
    }

    updateSaleDropdowns() {
        if (!this.saleRowsContainer) return;
        const cart = this.getCartQuantities();
        const selects = this.saleRowsContainer.querySelectorAll('.sale-product-select');

        selects.forEach(select => {
            const currentValue = select.value;
            const selfPid = Number(currentValue);
            const rowQtyInput = select.closest('.sale-row').querySelector('.sale-qty-input');
            const selfQty = parseInt(rowQtyInput.value, 10) || 0;

            // Rebuild options fully to automatically capture newly added products
            select.innerHTML = '<option value="" disabled selected>Select a product...</option>';

            this.products.forEach(p => {
                const option = document.createElement('option');
                option.value = String(p.id);

                let available = p.qty - (cart[p.id] || 0);
                if (p.id === selfPid) available += selfQty; // Add back this row's own selection

                option.textContent = `${p.name} (₹${this.formatCurrency(p.price)} - ${available} left)`;
                option.disabled = available <= 0 && p.id !== selfPid;
                select.appendChild(option);
            });

            if (currentValue && this.products.some(p => p.id === selfPid)) {
                select.value = currentValue;
            } else {
                select.value = "";
            }
        });
    }

    // UI Modal Interactions
    showReceipt(content) {
        this.receiptContent.innerHTML = content;
        this.receiptModal.classList.add('active');
    }

    showLastReceipt() {
        if (this.lastReceipt) {
            this.showReceipt(this.lastReceipt);
        } else {
            this.showToast('No transactions have been made yet to print a receipt.', 'warning');
        }
    }

    closeReceiptModal() {
        this.receiptModal.classList.remove('active');
    }

    closeHistoryModal() {
        this.historyModal.classList.remove('active');
    }

    showHistory(type) {
        this.currentHistoryType = type;

        // Sync dropdown UI
        if (this.filterHistory && this.filterHistory.value !== type) {
            this.filterHistory.value = type;
        }

        let filtered = [];
        let title = '';

        switch (type) {
            case 'income':
                filtered = this.transactions.filter(t => t.type === 'income');
                title = '📈 Income History';
                break;
            case 'expense':
                filtered = this.transactions.filter(t => t.type === 'expense');
                title = '📉 Expense History';
                break;
            case 'tax':
                filtered = this.transactions.filter(t => t.type === 'income');
                title = '🏛️ Tax Collection History';
                break;
            case 'profit':
                filtered = this.transactions;
                title = '💰 Net Profit History';
                break;
        }

        // Apply text search filter
        const query = this.searchHistory ? this.searchHistory.value.toLowerCase() : '';
        if (query) {
            filtered = filtered.filter(t =>
                (t.desc && t.desc.toLowerCase().includes(query)) ||
                (t.customer && t.customer.toLowerCase().includes(query))
            );
        }

        this.historyTitle.textContent = title;
        this.historyContent.innerHTML = '';

        if (filtered.length === 0) {
            this.historyContent.innerHTML = '<p class="text-center text-muted" style="padding: 2rem;">No matching transaction history available.</p>';
        } else {
            const table = document.createElement('table');
            table.className = 'table';

            let html = `<thead><tr><th>Date</th><th>Description</th><th class="text-right">Amount</th>${type === 'income' || type === 'profit' ? '<th class="text-center">Action</th>' : ''}</tr></thead><tbody>`;

            // Sort new to old
            const sorted = [...filtered].sort((a, b) => new Date(b.date) - new Date(a.date));

            sorted.forEach(t => {
                const d = new Date(t.date);
                const dateStr = d.toLocaleDateString() + '<br><small class="text-muted">' + d.toLocaleTimeString() + '</small>';

                let amtHtml = '';
                if (type === 'income' || type === 'profit') {
                    if (t.type === 'income') {
                        if (t.amount < 0) {
                            amtHtml = `<span style="color: #f97316; font-weight: bold;">-₹${this.formatCurrency(Math.abs(t.amount))}</span>`; // Orange color for refunds
                        } else {
                            amtHtml = `<span class="text-success">+₹${this.formatCurrency(t.amount)}</span>`;
                        }
                    } else {
                        amtHtml = `<span class="text-danger">-₹${this.formatCurrency(Math.abs(t.amount))}</span>`; // Expenses
                    }
                } else if (type === 'expense') {
                    amtHtml = `<span class="text-danger">-₹${this.formatCurrency(Math.abs(t.amount))}</span>`;
                } else if (type === 'tax') {
                    if (t.tax < 0) {
                        amtHtml = `<span style="color: #f97316; font-weight: bold;">-₹${this.formatCurrency(Math.abs(t.tax))}</span>`; // Orange color for negative tax
                    } else {
                        amtHtml = `<span class="text-warning">₹${this.formatCurrency(t.tax || 0)}</span>`;
                    }
                }

                let actionHtml = '';
                if (type === 'income' || type === 'profit') {
                    if (t.type === 'income' && t.amount > 0) {
                        if (t.isReturned) {
                            actionHtml = `
                                <td class="text-center">
                                    <span class="text-muted" style="font-size: 0.8rem; font-weight: bold; padding: 0.25rem 0.5rem; background:#f3f4f6; border-radius: 4px; border: 1px solid #e5e7eb;">Returned</span>
                                </td>
                            `;
                        } else if (t.items) {
                            actionHtml = `
                                <td class="text-center">
                                    <button class="btn btn-sm text-danger undo-btn" style="background:#fee2e2; border: 1px solid #fca5a5;" data-id="${t.id}" title="Refund & Return Items">Return</button>
                                </td>
                            `;
                        } else {
                            actionHtml = `
                                <td class="text-center">
                                    <button class="btn btn-sm btn-outline text-muted" style="cursor: not-allowed;" title="Legacy transaction. Cannot be returned.">N/A</button>
                                </td>
                            `;
                        }
                    } else if (t.type === 'income' && t.amount < 0) {
                        actionHtml = `
                            <td class="text-center">
                                <span class="text-danger" style="font-size: 0.8rem; font-weight: bold;">Refund</span>
                            </td>
                        `;
                    } else {
                        actionHtml = `<td></td>`;
                    }
                }

                html += `<tr>
                    <td style="white-space:nowrap">${dateStr}</td>
                    <td>${this.escapeHTML(t.desc)}</td>
                    <td class="text-right font-bold">${amtHtml}</td>
                    ${actionHtml}
                </tr>`;
            });

            html += `</tbody>`;
            table.innerHTML = html;
            this.historyContent.appendChild(table);

            // Bind Return Buttons
            this.historyContent.querySelectorAll('.undo-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const id = e.currentTarget.getAttribute('data-id');
                    this.returnTransaction(id);
                });
            });
        }

        this.historyModal.classList.add('active');
    }

    returnTransaction(id) {
        if (!confirm('Are you sure you want to refund this sale and return items to inventory?')) return;
        const idx = this.transactions.findIndex(t => t.id === id);
        if (idx === -1) return;

        const t = this.transactions[idx];
        if (t.type === 'income' && t.items && !t.isReturned) {
            // Restore inventory
            t.items.forEach(item => {
                const product = this.products.find(p => p.id === item.id);
                if (product) {
                    product.qty += item.qty;
                } else {
                    // Re-create the product if it was previously deleted
                    this.products.push({
                        id: item.id,
                        name: item.name,
                        qty: item.qty,
                        price: item.price || 0
                    });
                }
            });

            t.isReturned = true; // Mark as returned

            // Add new refund log to history
            this.transactions.push({
                id: Date.now().toString(),
                type: 'income',
                customer: t.customer || '',
                desc: `Refund: Orig. Order #${t.id} (${t.desc})`,
                amount: -(t.amount || 0),
                tax: -(t.tax || 0),
                date: new Date().toISOString()
            });

            // Update UI fully
            this.saveState();
            this.render();
            this.showHistory(this.currentHistoryType);
        }
    }

    // Helper Functions
    sanitizeInput(str) {
        return str ? str.trim() : '';
    }

    // Protect against basic XSS vectors when rendering
    escapeHTML(str) {
        const span = document.createElement('span');
        span.textContent = str;
        return span.innerHTML;
    }

    formatCurrency(amount) {
        return amount.toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    showToast(message, type = 'default') {
        if (!this.toastContainer) return;

        const toast = document.createElement('div');
        toast.className = 'toast show';

        // Setup styling based on type
        let bg = '#1f2937';
        let color = '#fff';
        let icon = 'ℹ️';
        if (type === 'error') {
            bg = '#ef4444';
            icon = '⚠️';
        } else if (type === 'success') {
            bg = '#10b981';
            icon = '✅';
        } else if (type === 'warning') {
            bg = '#f59e0b';
            icon = '🟠';
        }

        toast.style.cssText = `
            background-color: ${bg};
            color: ${color};
            padding: 12px 20px;
            border-radius: 8px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            font-size: 0.875rem;
            display: flex;
            align-items: center;
            gap: 10px;
            animation: slideInRight 0.3s ease-out forwards;
            min-width: 250px;
        `;

        toast.innerHTML = `<span>${icon}</span> <span>${this.escapeHTML(message)}</span>`;
        this.toastContainer.appendChild(toast);

        // Auto remove
        setTimeout(() => {
            toast.style.animation = 'fadeOut 0.3s ease-out forwards';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// Instantiate the system once DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    window.shopManager = new ShopManager();
});