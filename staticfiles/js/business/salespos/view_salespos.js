document.addEventListener('DOMContentLoaded', () => {
    const itemsCategorie = document.querySelectorAll('.categorie-item');
    const subCategorieContainer = document.querySelector('.subcategorie-nav');
    const products = document.querySelectorAll('.computers-printers');
    let currentPage = 1;
    const productsPerPage = 12;
    let currentProducts = [];
    const searchInput = document.getElementById('search');

    function setActiveAndLoadCategorie(item) {
        itemsCategorie.forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        const categorie = item.getAttribute('id-category');
        setSubCategorie(categorie);
    }

    itemsCategorie.forEach(item => {
        item.addEventListener('click', () => {
            setActiveAndLoadCategorie(item);
        });
    });

    if (itemsCategorie.length > 0) {
        setActiveAndLoadCategorie(itemsCategorie[0]);
    }

    function setSubCategorie(categorie_id){
        if (!categorie_id) return;
        fetch(`/salespos/category/${categorie_id}/`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': '{{ csrf_token }}'
            },
            credentials: 'same-origin'
        })
        .then(response => {
            if (!response.ok) throw new Error("Erreur serveur");
            return response.json();
        })
        .then(data => {
            if (data.error) {
                console.error("Erreur:", data.error);
                return;
            }

            subCategorieContainer.innerHTML = ''; // Vide le conteneur

            data.forEach((subcategory, index) => {
                const li = document.createElement('li');
                li.className = "subcategorie-item";
                li.setAttribute("id-subcategorie", subcategory.id); // 🔧 Ajout ici
                if (index === 0) {
                    li.classList.add("active");
                    setActiveAndLoadSubCategorie(li,categorie_id);
                }

                const span = document.createElement('span');
                span.className = "subcategorie-text";
                span.textContent = subcategory.name;
                li.appendChild(span);

                li.addEventListener('click', () => { // 🔧 Ajout du clic dynamique
                    setActiveAndLoadSubCategorie(li,categorie_id);
                });

                subCategorieContainer.appendChild(li);
            });

        })
        .catch(error => console.error('Erreur de récupération:', error));
    }

    function setActiveAndLoadSubCategorie(item,categorie_id) {
        const allSubCats = subCategorieContainer.querySelectorAll('.subcategorie-item');
        allSubCats.forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        const subcategorieId = item.getAttribute('id-subcategorie');
        loadProducts(subcategorieId,categorie_id)
    }
    function loadProducts(subcategorie,category) {
        if (!subcategorie) return;
        if (!category) return;
        fetch(`/salespos/products/${category}/${subcategorie}/`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': '{{ csrf_token }}'
            },
            credentials: 'same-origin'
        })
        .then(response => {
            if (!response.ok) throw new Error("Erreur serveur");
            return response.json();
        })
        .then(data => {
            if (data.error) {
                console.error("Erreur:", data.error);
                return;
            }
            currentProducts = [];
            if(data.products){
                currentProducts = data.products;
            }
            displayPaginatedProducts();
        })
        .catch(error => console.error('Erreur de récupération:', error));
    }

    function displayPaginatedProducts(filteredProducts = currentProducts) {
        const productsContainer = document.querySelector('.computers-printers');
        productsContainer.innerHTML = '';

        const startIndex = (currentPage - 1) * productsPerPage;
        const endIndex = startIndex + productsPerPage;
        const paginatedProducts = filteredProducts.slice(startIndex, endIndex);

        if (paginatedProducts.length === 0) {
            displayNoResultsMessage();
            return;
        }

        paginatedProducts.forEach(product => {
            const productDiv = document.createElement('div');
            productDiv.classList.add('computer-printer');
            productDiv.innerHTML = `
                <div class="computer-printer-photo">
                    <img src="/static/${product.image}">
                </div>
                <div class="computer-printer-designation" data-barcode="${product.barcode}">
                    ${product.name}
                </div>
                <div class="computer-printer-selling-price">
                    ${product.selling_price} KMF
                </div>
                <div class="computer-printer-adjust">
                    <div class="adjust-decrease">
                        <img src="/static/img/icons/bootstrap-icons-1.13.1/dash.svg">
                    </div>
                    <div class="adjust-input">
                        <input type="number" class="form-control quantity" readonly value="1">
                    </div>
                    <div class="adjust-increase">
                        <img src="/static/img/icons/bootstrap-icons-1.13.1/plus.svg">
                    </div>
                </div>
                <button type="button" class="add-cart" data-selling_price="${product.selling_price}" data-quantity="${product.quantity}" data-id="${product.id}">
                    Ajoutez
                </button>
            `;

            const addCartButton = productDiv.querySelector('.add-cart');
            if (product.quantity === 0) {
                addCartButton.style.backgroundColor = '#E05447';
                addCartButton.textContent = 'Rupture';
                addCartButton.disabled = true;
            } else if (product.stock_alert < product.quantity) {
                addCartButton.style.backgroundColor = '#3282B4';
            } else {
                addCartButton.style.backgroundColor = '#FF9D00';
            }

            productsContainer.appendChild(productDiv);
        });

        document.querySelectorAll('.adjust-decrease').forEach(button => {
            button.addEventListener('click', () => {
                const input = button.closest('.computer-printer').querySelector('.quantity');
                let val = parseInt(input.value);
                if (val > 0) input.value = val - 1;
            });
        });

        document.querySelectorAll('.adjust-increase').forEach(button => {
            button.addEventListener('click', () => {
                const input = button.closest('.computer-printer').querySelector('.quantity');
                let val = parseInt(input.value);
                input.value = val + 1;
            });
        });

        document.querySelectorAll('.add-cart').forEach(button => {
            button.addEventListener('click', () => {
                const quantityInput = button.closest('.computer-printer').querySelector('.quantity');
                const quantity = parseInt(quantityInput.value);
                const stockQuantity = parseInt(button.getAttribute('data-quantity'));
                const productId = parseInt(button.getAttribute('data-id'));
                const sellingPrice = parseInt(button.getAttribute('data-selling_price'));
                if (button.textContent === 'Rupture') {
                    Swal.fire({ icon: 'error', title: 'Produit en rupture de stock', text: 'Désolé, ce produit n\'est plus disponible.' });
                } else if (quantity === 0) {
                    Swal.fire({ icon: 'warning', title: 'Quantité insuffisante', text: 'Veuillez spécifier une quantité avant d\'ajouter le produit au panier.' });
                } else if (quantity > stockQuantity) {
                    Swal.fire({ icon: 'error', title: 'Quantité trop élevée', text: `Vous ne pouvez pas ajouter plus de ${stockQuantity} unités.` });
                } else {
                    fetch(`/salespos/products/${productId}/${quantity}/${sellingPrice}/cart/`, {
                        method: 'GET',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRFToken': '{{ csrf_token }}'
                        },
                        credentials: 'same-origin'
                    })
                    .then(response => response.json())
                    .then(data => {
                        if (!data.error) {
                            fetchCart();
                        }
                    });
                }
            });
        });
        function displayNoResultsMessage() {
            const productsContainer = document.querySelector('.computers-printers');
            productsContainer.innerHTML = '<p>Aucun produit trouvé.</p>';
        }
        addPaginationControls();
        function addPaginationControls() {
            const paginationContainer = document.querySelector('.pagination');
            paginationContainer.innerHTML = ''; // Nettoyer l'ancien contenu
        
            const totalPages = Math.ceil(currentProducts.length / productsPerPage);
            if (totalPages <= 1) return;
        
            const paginationDiv = document.createElement('div');
            paginationDiv.classList.add('pagination-controls');
        
            const prevBtn = document.createElement('button');
            prevBtn.textContent = 'Précédent';
            prevBtn.disabled = currentPage === 1;
            prevBtn.addEventListener('click', () => {
                currentPage--;
                displayPaginatedProducts();
            });
        
            const nextBtn = document.createElement('button');
            nextBtn.textContent = 'Suivant';
            nextBtn.disabled = currentPage === totalPages;
            nextBtn.addEventListener('click', () => {
                currentPage++;
                displayPaginatedProducts();
            });
        
            paginationDiv.appendChild(prevBtn);
            paginationDiv.appendChild(document.createTextNode(` Page ${currentPage} sur ${totalPages} `));
            paginationDiv.appendChild(nextBtn);
        
            paginationContainer.appendChild(paginationDiv);
        }
    }

    fetchCart();

    function fetchCart() {
        fetch('/salespos/cart/', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': '{{ csrf_token }}'
            },
            credentials: 'same-origin'
        })
        .then(response => response.json())
        .then(data => {
            const cartWrapper = document.querySelector('.cart-wrapper');
            if (!data.items || data.items.length === 0) {
                cartWrapper.style.display = 'none';
                return;
            } else {
                cartWrapper.style.display = 'flex';
            }

            cartWrapper.innerHTML = '';
            const cartHTML = document.createElement('div');
            cartHTML.classList.add('cart');
            cartHTML.innerHTML = `
                <div class="title-cart"><span>PANIER</span></div>
                <div class="quote"><span>${data.viewMode} - Date ${data.date} - ${data.time}</span></div>
            `;
            const gwahanwr = document.createElement('div');
            gwahanwr.classList.add('cart-item-wrapper');
            gwahanwr.innerHTML = `<div class="cart-gwahanwr"></div>`;
            cartHTML.appendChild(gwahanwr);
            data.items.forEach(item => {
                const itemHTML = document.createElement('div');
                itemHTML.classList.add('cart-item');
                itemHTML.innerHTML = `
                    <div class="cart-item-designation">${item.quantity} x ${item.designation}</div>
                    <div class="cart-item-price">
                        <span>${item.total_price} KMF</span>
                        <div class="btn-decrease ms-1" id="btn-decrease" data-id="${item.id}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512">
                                <path d="M432 256c0 17.7-14.3 32-32 32L48 288c-17.7 0-32-14.3-32-32s14.3-32 32-32l352 0c17.7 0 32 14.3 32 32z"/>
                            </svg>
                        </div>
                        <div class="btn-increase ms-1" id="btn-increase" data-id="${item.id}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512">
                                <path d="M256 80c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 144L48 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l144 0 0 144c0 17.7 14.3 32 32 32s32-14.3 32-32l0-144 144 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-144 0 0-144z"/>
                            </svg>
                        </div>
                        <div class="btn-delete ms-1" id="btn-delete" data-id="${item.id}">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512">
                                <path d="M135.2 17.7L128 32 32 32C14.3 32 0 46.3 0 64S14.3 96 32 96l384 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-96 0-7.2-14.3C307.4 6.8 296.3 0 284.2 0L163.8 0c-12.1 0-23.2 6.8-28.6 17.7zM416 128L32 128 53.2 467c1.6 25.3 22.6 45 47.9 45l245.8 0c25.3 0 46.3-19.7 47.9-45L416 128z"/>
                            </svg>
                        </div>
                    </div>
                `;
                cartHTML.appendChild(itemHTML);
            });
            cartWrapper.appendChild(cartHTML);
            if(data.total_amount){
                const totalamountHTML = document.createElement('div');
                totalamountHTML.classList.add('cart-total-amount');
                totalamountHTML.innerHTML = ``;
                const gwahanwr = document.createElement('div');
                gwahanwr.classList.add('cart-item-wrapper');
                gwahanwr.innerHTML = `<div class="cart-gwahanwr"></div>`;
                totalamountHTML.appendChild(gwahanwr);
                const infototalamountHTML = document.createElement('div');
                infototalamountHTML.classList.add('total-amount-item');
                infototalamountHTML.innerHTML = `
                    <div>Sous-total</div>
                    <span>${data.total_amount} KMF</span>
                `;
                
                totalamountHTML.appendChild(infototalamountHTML);
                cartHTML.appendChild(totalamountHTML);
            }
            if(data.discount){
                const discountHTML = document.createElement('div');
                discountHTML.classList.add('cart-discount');
                discountHTML.innerHTML = ``;
                const infodiscountHTML = document.createElement('div');
                infodiscountHTML.classList.add('discount-item');
                infodiscountHTML.innerHTML = `
                    <div>Rémise</div>
                    <span>${data.discount} KMF</span>
                `;
                
                discountHTML.appendChild(infodiscountHTML);
                cartHTML.appendChild(discountHTML);
            }
            if(data.total){
                const totalHTML = document.createElement('div');
                totalHTML.classList.add('cart-total');
                totalHTML.innerHTML = ``;
                const infototalHTML = document.createElement('div');
                infototalHTML.classList.add('total-item');
                infototalHTML.innerHTML = `
                    <div>Total</div>
                    <span>${data.total} KMF</span>
                `;
                
                totalHTML.appendChild(infototalHTML);
                cartHTML.appendChild(totalHTML);
            }
            const btnCartHTML = document.createElement('div');
            btnCartHTML.classList.add('btn-cart');
            btnCartHTML.innerHTML = `
                <div class="btn-client" id="discount"><img src="/static/img/icons/bootstrap-icons-1.13.1/coin.svg"><span>Réduction</span></div>
                <div class="btn-sales-document" id="devis"><img src="/static/img/icons/bootstrap-icons-1.13.1/printer.svg"><span>Devis</span></div>
                <div class="btn-payment" id="payment"><img src="/static/img/icons/bootstrap-icons-1.13.1/cash.svg"><span>Paiement</span></div>
                <div class="btn-payment" id="invoice"><img src="/static/img/icons/bootstrap-icons-1.13.1/printer.svg"><span>Facture</span></div>
            `;
            cartWrapper.appendChild(btnCartHTML);

            const discountButton = document.getElementById('discount');
            discountButton.addEventListener('click', () => {
                fetchDiscount();
            });

            const paymentButton = document.getElementById('payment');
            paymentButton.addEventListener('click', () => {
                fetchViewMode();
                fetchPayment();
            });

            const invoiceButton = document.getElementById('invoice');
            invoiceButton.addEventListener('click', () => {
                fetchViewMode();
                fetchinvoice();
            });

            const devisButton = document.getElementById('devis');
            devisButton.addEventListener('click', () => {
                fetchDevis();
            });
            document.querySelectorAll('.btn-increase').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-id');
                    increaseQuantity(id);
                });
            });

            document.querySelectorAll('.btn-decrease').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-id');
                    decreaseQuantity(id);
                });
            });

            document.querySelectorAll('.btn-delete').forEach(btn => {
                btn.addEventListener('click', () => {
                    const id = btn.getAttribute('data-id');
                    deleteItem(id);
                });
            });
        });
    }

    function fetchDiscount() {
        Swal.fire({
            title: 'Saisir une remise',
            html: `
                <input type="number" step="0.01" name="discount" id="add-discount" class="form-control" placeholder="Montant de la remise" required>
            `,
            showCancelButton: true,
            confirmButtonText: 'Valider',
            cancelButtonText: 'Annuler',
            customClass: {
                confirmButton: 'custom-confirm',
                cancelButton: 'custom-cancel',
                title: 'custom-title',
            },
            preConfirm: () => {
                const discountValue = document.getElementById('add-discount').value;
                if (!discountValue || parseFloat(discountValue) < 0) {
                    Swal.showValidationMessage('Veuillez entrer une remise valide.');
                    return false;
                }
                return parseFloat(discountValue);
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const discount = result.value;
                fetch(`/salespos/apply-discount/?discount=${encodeURIComponent(discount)}`, {
                    method: 'GET'
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        Swal.fire('Remise appliquée !', '', 'success').then((result) => {
                            if (result.isConfirmed) {
                                fetchCart();
                            }
                        });
                    } else {
                        Swal.fire('Erreur', data.error || 'Une erreur est survenue', 'error');
                    }
                });
            }
        });
    }

    function fetchPayment() {
        fetch(`/salespos/last-cart/`, {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                alert(data.error);
                return;
            }

            const store = data.store;
            const cart = data.cart;
            const items = data.items;

            const total_amount = cart.total_amount;
            const discount = cart.discount;
            const total = cart.total;
            const amount_paid = total;

            let paymentMessage = '';
            if (amount_paid === 0) {
                paymentMessage = `<p><strong>Aucun paiement n'a encore été effectué.</strong></p>`;
            } else if (amount_paid < total) {
                paymentMessage = `<p><strong>Le reste du paiement sera réglé sous 30 jours.</strong></p>`;
            } else if (amount_paid === total) {
                paymentMessage = `<p><strong>Le paiement a été réglé en totalité.</strong></p>`;
            }
            const formattedPhone = formatPhoneNumber(store.phone);
            let html = `
            <html>
            <head>
                <title>Facture</title>
                <style>
                    * {
                        box-sizing: border-box;
                    }
                    body {
                        font-family: 'Arial', sans-serif;
                        background-color: #fefdf9;
                        color: #000;
                        margin: 0;
                        padding: 0;
                    }
                    .page {
                        width: 210mm;
                        height: 297mm;
                        padding: 10mm 10mm 20mm 10mm;
                        display: flex;
                        flex-direction: column;
                        justify-content: space-between;
                        page-break-after: always;
                    }
                    .header {
                        display: flex;
                        flex-direction: column;
                        margin-bottom: 20px;
                    }
                    .image-logo {
                        width: 100%;
                        max-width: 450px;
                        height: auto;
                    }
                    .image-logo img {
                        width: 100%;
                        height: auto;
                    }
                    .header h1 {
                        font-size: 36px;
                        font-weight: bold;
                        margin: 0;
                        margin-top: 10px;
                    }
                    .info {
                        font-size: 14px;
                        line-height: 1.6;
                    }
                    .info b {
                        text-transform: uppercase;
                        display: block;
                        margin-bottom: 5px;
                    }
                    .info p {
                        margin-bottom: -10px;
                    }
                    .badge {
                        font-size: 14px;
                        border: 1px solid #000;
                        border-radius: 25px;
                        padding: 5px 15px;
                        margin-top: 10px;
                        display: inline-block;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        border: 2px solid #000;
                        margin-top: 20px;
                    }
                    th, td {
                        border: 2px solid #000;
                        padding: 10px;
                        text-align: center;
                        font-size: 13px;
                    }
                    th {
                        background-color: #000;
                        color: #fff;
                    }
                    td {
                        word-break: break-word;
                    }
                    .totals {
                        text-align: right;
                        font-size: 15px;
                        margin-top: 25px;
                    }
                    .totals p {
                        margin: 4px 0;
                    }
                    .total-bold {
                        background-color: #000;
                        color: #fff;
                        font-size: 17px;
                        font-weight: bold;
                        padding: 8px;
                        display: inline-block;
                    }
                    .footer-message {
                        text-align: right;
                        font-size: 14px;
                        padding-top: 15px;
                    }

                    @media print {
                        @page {
                            size: A4;
                            margin: 0;
                        }
                        body {
                            margin: 0 !important;
                            padding: 0 !important;
                            -webkit-print-color-adjust: exact !important;
                            print-color-adjust: exact !important;
                        }
                        th {
                            background-color: #000 !important;
                            color: #fff !important;
                        }
                    }
                </style>
            </head>
            <body>
                <div class="page">
                    <div>
                        <div class="header">
                            <div class="image-logo">
                                <img src="/static/img/logo/logo.png">
                            </div>
                            <div style="margin-top: 10px;">
                                <h1>${amount_paid === total ? 'FACTURE ACQUITTÉE' : 'FACTURE'}</h1>
                                <div class="badge">Facture n°${cart.reference}</div>
                                <div class="badge">${cart.created_at}</div>
                            </div>
                        </div>

                        <div style="display: flex; justify-content: space-between;">
                            <div class="info">
                                <b>${store.name}</b>
                                <p>${store.location}</p>
                                <p>R : ${store.registration_number}</p>
                                <p>Tél : ${formattedPhone}</p>
                                <p>E-mail : ${store.email}</p>
                            </div>
                        </div>

                        <table>
                            <thead>
                                <tr>
                                    <th>DESCRIPTION</th>
                                    <th>PRIX</th>
                                    <th>QUANTITÉ</th>
                                    <th>TOTAL</th>
                                </tr>
                            </thead>
                            <tbody>`;

            items.forEach(item => {
                html += `
                                <tr>
                                    <td style="text-align: left;">${item.product_name}</td>
                                    <td>${item.unit_price.toFixed(2)} KMF</td>
                                    <td>${item.quantity}</td>
                                    <td>${item.total_price.toFixed(2)} KMF</td>
                                </tr>`;
            });

            html += `
                            </tbody>
                        </table>

                        <div class="totals">
                            <p><strong>Sous total :</strong> ${total_amount.toFixed(2)} KMF</p>
                            <p><strong>Remise :</strong> ${discount.toFixed(2)} KMF</p>
                            <p class="total-bold">TOTAL : ${total.toFixed(2)} KMF</p>
                        </div>
                    </div>

                    <div class="footer-message">
                        ${paymentMessage}
                    </div>
                </div> <!-- .page -->
            </body>
            </html>`;

            const printWindow = window.open();
            printWindow.document.open();
            printWindow.document.write(html);
            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
            printWindow.close();
            newInvoice(amount_paid);
        })
        .catch(error => {
            console.error('Erreur lors du fetch:', error);
        });
    }

    function fetchDevis(){
        fetch('/salespos/last-cart/', {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                alert(data.error);
                return;
            }

            const store = data.store;
            const cart = data.cart;
            const items = data.items;

            const total_amount = cart.total_amount;
            const discount = cart.discount;
            const total = cart.total;
            const formattedPhone = formatPhoneNumber(store.phone);
            let paymentMessage = `<p><strong>Merci pour votre visite !</strong></p>`;
            let html = `
            <html>
            <head>
                <title>Facture</title>
                <style>
                    * {
                        box-sizing: border-box;
                    }
                    body {
                        font-family: 'Arial', sans-serif;
                        background-color: #fefdf9;
                        color: #000;
                        margin: 0;
                        padding: 0;
                    }
                    .page {
                        width: 210mm;
                        height: 297mm;
                        padding: 10mm 10mm 20mm 10mm;
                        display: flex;
                        flex-direction: column;
                        justify-content: space-between;
                        page-break-after: always;
                    }
                    .header {
                        display: flex;
                        flex-direction: column;
                        margin-bottom: 20px;
                    }
                    .image-logo {
                        width: 100%;
                        max-width: 450px;
                        height: auto;
                    }
                    .image-logo img {
                        width: 100%;
                        height: auto;
                    }
                    .header h1 {
                        font-size: 36px;
                        font-weight: bold;
                        margin: 0;
                        margin-top: 10px;
                    }
                    .info {
                        font-size: 14px;
                        line-height: 1.6;
                    }
                    .info b {
                        text-transform: uppercase;
                        display: block;
                        margin-bottom: 5px;
                    }
                    .info p {
                        margin-bottom: -10px;
                    }
                    .badge {
                        font-size: 14px;
                        border: 1px solid #000;
                        border-radius: 25px;
                        padding: 5px 15px;
                        margin-top: 10px;
                        display: inline-block;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        border: 2px solid #000;
                        margin-top: 20px;
                    }
                    th, td {
                        border: 2px solid #000;
                        padding: 10px;
                        text-align: center;
                        font-size: 13px;
                    }
                    th {
                        background-color: #000;
                        color: #fff;
                    }
                    td {
                        word-break: break-word;
                    }
                    .totals {
                        text-align: right;
                        font-size: 15px;
                        margin-top: 25px;
                    }
                    .totals p {
                        margin: 4px 0;
                    }
                    .total-bold {
                        background-color: #000;
                        color: #fff;
                        font-size: 17px;
                        font-weight: bold;
                        padding: 8px;
                        display: inline-block;
                    }
                    .footer-message {
                        text-align: right;
                        font-size: 14px;
                        padding-top: 15px;
                    }

                    @media print {
                        @page {
                            size: A4;
                            margin: 0;
                        }
                        body {
                            margin: 0 !important;
                            padding: 0 !important;
                            -webkit-print-color-adjust: exact !important;
                            print-color-adjust: exact !important;
                        }
                        th {
                            background-color: #000 !important;
                            color: #fff !important;
                        }
                    }
                </style>
            </head>
            <body>
                <div class="page">
                    <div>
                        <div class="header">
                            <div class="image-logo">
                                <img src="/static/img/logo/logo.png">
                            </div>
                            <div style="margin-top: 10px;">
                                <h1>Devis</h1>
                                <div class="badge">Référence n°${cart.reference}</div>
                                <div class="badge">${cart.created_at}</div>
                            </div>
                        </div>

                        <div style="display: flex; justify-content: space-between;">
                            <div class="info">
                                <b>${store.name}</b>
                                <p>${store.location}</p>
                                <p>R : ${store.registration_number}</p>
                                <p>Tél : ${formattedPhone}</p>
                                <p>E-mail : ${store.email}</p>
                            </div>
                        </div>

                        <table>
                            <thead>
                                <tr>
                                    <th>DESCRIPTION</th>
                                    <th>PRIX</th>
                                    <th>QUANTITÉ</th>
                                    <th>TOTAL</th>
                                </tr>
                            </thead>
                            <tbody>`;

            items.forEach(item => {
                html += `
                                <tr>
                                    <td style="text-align: left;">${item.product_name}</td>
                                    <td>${item.unit_price.toFixed(2)} KMF</td>
                                    <td>${item.quantity}</td>
                                    <td>${item.total_price.toFixed(2)} KMF</td>
                                </tr>`;
            });

            html += `
                            </tbody>
                        </table>

                        <div class="totals">
                            <p><strong>Sous total :</strong> ${total_amount.toFixed(2)} KMF</p>
                            <p><strong>Remise :</strong> ${discount.toFixed(2)} KMF</p>
                            <p class="total-bold">TOTAL : ${total.toFixed(2)} KMF</p>
                        </div>
                    </div>

                    <div class="footer-message">
                        ${paymentMessage}
                    </div>
                </div> <!-- .page -->
            </body>
            </html>`;

            const printWindow = window.open();
            printWindow.document.open();
            printWindow.document.write(html);
            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        })
        .catch(error => {
            console.error('Erreur lors du fetch:', error);
        });
    }

    function fetchinvoice() {
        Swal.fire({
            title: 'Saisir le montant payé',
            html: `
                <input type="number" step="0.01" name="amount_paid" id="add-amount_paid" class="form-control" placeholder="Montant payé" required>
            `,
            showCancelButton: true,
            confirmButtonText: 'Valider',
            cancelButtonText: 'Annuler',
            customClass: {
                confirmButton: 'custom-confirm',
                cancelButton: 'custom-cancel',
                title: 'custom-title',
            },
            preConfirm: () => {
                const amountPaidValue = document.getElementById('add-amount_paid').value;
                if (!amountPaidValue || parseFloat(amountPaidValue) < 0) {
                    Swal.showValidationMessage('Veuillez entrer un montant valide.');
                    return false;
                }
                return parseFloat(amountPaidValue);
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const amount_paid = result.value;
                fetch(`/salespos/last-cart/`, {
                        method: 'GET'
                    })
                    .then(response => response.json())
                    .then(data => {
                        if (data.error) {
                    alert(data.error);
                    return;
                }

                const store = data.store;
                const cart = data.cart;
                const items = data.items;

                const total_amount = cart.total_amount;
                const discount = cart.discount;
                const total = cart.total;
                const formattedPhone = formatPhoneNumber(store.phone);
                let paymentMessage = '';    
                if (amount_paid === 0) {
                    paymentMessage = `<p><strong>Aucun paiement n'a encore été effectué.</strong></p>`;
                } else if (amount_paid < total) {
                    paymentMessage = `<p><strong>Le reste du paiement sera réglé sous 30 jours.</strong></p>`;
                } else if (amount_paid === total) {
                    paymentMessage = `<p><strong>Le paiement a été réglé en totalité.</strong></p>`;
                }

                let html = `
                <html>
                <head>
                    <title>Facture</title>
                    <style>
                        * {
                            box-sizing: border-box;
                        }
                        body {
                            font-family: 'Arial', sans-serif;
                            background-color: #fefdf9;
                            color: #000;
                            margin: 0;
                            padding: 0;
                        }
                        .page {
                            width: 210mm;
                            height: 297mm;
                            padding: 10mm 10mm 20mm 10mm;
                            display: flex;
                            flex-direction: column;
                            justify-content: space-between;
                            page-break-after: always;
                        }
                        .header {
                            display: flex;
                            flex-direction: column;
                            margin-bottom: 20px;
                        }
                        .image-logo {
                            width: 100%;
                            max-width: 450px;
                            height: auto;
                        }
                        .image-logo img {
                            width: 100%;
                            height: auto;
                        }
                        .header h1 {
                            font-size: 36px;
                            font-weight: bold;
                            margin: 0;
                            margin-top: 10px;
                        }
                        .info {
                            font-size: 14px;
                            line-height: 1.6;
                        }
                        .info b {
                            text-transform: uppercase;
                            display: block;
                            margin-bottom: 5px;
                        }
                        .info p {
                            margin-bottom: -10px;
                        }
                        .badge {
                            font-size: 14px;
                            border: 1px solid #000;
                            border-radius: 25px;
                            padding: 5px 15px;
                            margin-top: 10px;
                            display: inline-block;
                        }
                        table {
                            width: 100%;
                            border-collapse: collapse;
                            border: 2px solid #000;
                            margin-top: 20px;
                        }
                        th, td {
                            border: 2px solid #000;
                            padding: 10px;
                            text-align: center;
                            font-size: 13px;
                        }
                        th {
                            background-color: #000;
                            color: #fff;
                        }
                        td {
                            word-break: break-word;
                        }
                        .totals {
                            text-align: right;
                            font-size: 15px;
                            margin-top: 25px;
                        }
                        .totals p {
                            margin: 4px 0;
                        }
                        .total-bold {
                            background-color: #000;
                            color: #fff;
                            font-size: 17px;
                            font-weight: bold;
                            padding: 8px;
                            display: inline-block;
                        }
                        .footer-message {
                            text-align: right;
                            font-size: 14px;
                            padding-top: 15px;
                        }

                        @media print {
                            @page {
                                size: A4;
                                margin: 0;
                            }
                            body {
                                margin: 0 !important;
                                padding: 0 !important;
                                -webkit-print-color-adjust: exact !important;
                                print-color-adjust: exact !important;
                            }
                            th {
                                background-color: #000 !important;
                                color: #fff !important;
                            }
                        }
                    </style>
                </head>
                <body>
                    <div class="page">
                        <div>
                            <div class="header">
                                <div class="image-logo">
                                    <img src="/static/img/logo/logo.png">
                                </div>
                                <div style="margin-top: 10px;">
                                    <h1>${amount_paid === total ? 'FACTURE ACQUITTÉE' : 'FACTURE'}</h1>
                                    <div class="badge">Facture n°${cart.reference}</div>
                                    <div class="badge">${cart.created_at}</div>
                                </div>
                            </div>

                            <div style="display: flex; justify-content: space-between;">
                                <div class="info">
                                    <b>${store.name}</b>
                                    <p>${store.location}</p>
                                    <p>R : ${store.registration_number}</p>
                                    <p>Tél : ${formattedPhone}</p>
                                    <p>E-mail : ${store.email}</p>
                                </div>
                            </div>

                            <table>
                                <thead>
                                    <tr>
                                        <th>DESCRIPTION</th>
                                        <th>PRIX</th>
                                        <th>QUANTITÉ</th>
                                        <th>TOTAL</th>
                                    </tr>
                                </thead>
                                <tbody>`;

                items.forEach(item => {
                    html += `
                                    <tr>
                                        <td style="text-align: left;">${item.product_name}</td>
                                        <td>${item.unit_price.toFixed(2)} KMF</td>
                                        <td>${item.quantity}</td>
                                        <td>${item.total_price.toFixed(2)} KMF</td>
                                    </tr>`;
                });

                html += `
                                </tbody>
                            </table>

                            <div class="totals">
                                <p><strong>Sous total :</strong> ${total_amount.toFixed(2)} KMF</p>
                                <p><strong>Remise :</strong> ${discount.toFixed(2)} KMF</p>
                                <p class="total-bold">TOTAL : ${total.toFixed(2)} KMF</p>
                            </div>
                        </div>

                        <div class="footer-message">
                            ${paymentMessage}
                        </div>
                    </div> <!-- .page -->
                </body>
                </html>`;

                const printWindow = window.open();
                printWindow.document.open();
                printWindow.document.write(html);
                printWindow.document.close();
                printWindow.focus();
                printWindow.print();
                printWindow.close();
                newInvoice(amount_paid);
                })
                .catch(error => {
                    console.error('Erreur lors du fetch:', error);
                });
            }
        });
    }

    function newOrder() {
        fetch('/salespos/new/order/', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': '{{ csrf_token }}'
            },
            credentials: 'same-origin'
        })
        .then(response => response.json())
        .then(data => {
            Swal.fire({
                title: 'Nouvelle commande',
                text: 'Voulez-vous commencer une nouvelle commande ?',
                icon: 'info',
                confirmButtonText: 'OK'
            }).then(result => {
                if (result.isConfirmed) {
                    fetchCart();
                }
            });
        });
    }
    document.getElementById('new_order').addEventListener('click', newOrder);

    function newInvoice(amount_paid) {
        fetch(`/salespos/new/invoice/?amount_paid=${encodeURIComponent(amount_paid)}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': '{{ csrf_token }}'
            },
            credentials: 'same-origin'
        })
        .then(response => response.json())
        .then(data => {
            Swal.fire({
                title: 'Paiement réussi',
                text: 'Le client a payé et la commande a été finalisée avec succès.',
                icon: 'success',
                confirmButtonText: 'Commencer une nouvelle commande'
            }).then(result => {
                if (result.isConfirmed) {
                    fetchCart(); // Vider le panier pour une nouvelle commande
                }
            });
        })
        .catch(error => {
            console.error('Erreur lors de la création de la facture :', error);
            Swal.fire({
                title: 'Erreur',
                text: 'Une erreur est survenue lors de l’enregistrement de la commande.',
                icon: 'error',
                confirmButtonText: 'Fermer'
            });
        });
    }

    function increaseQuantity(itemId) {
        fetch(`/salespos/cart/increase/${itemId}/`, {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                fetchCart();
            } else {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                    confirmButtonText: 'OK'
                });
            }
        });
    }

    function decreaseQuantity(itemId) {
        fetch(`/salespos/cart/decrease/${itemId}/`, {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                fetchCart();
            } else {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                    confirmButtonText: 'OK'
                });
            }
        });
    }

    function deleteItem(itemId) {
        fetch(`/salespos/cart/delete/${itemId}/`, {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                fetchCart();
            } else {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                    confirmButtonText: 'OK'
                });
            }
        });
    }
    
    searchInput.addEventListener('input', () => {
        const query = searchInput.value.trim().toLowerCase();

        if (query === '') {
            displayPaginatedProducts(); // Réinitialise la liste
            return;
        }

        const filtered = currentProducts.filter(product => {
            const nameMatch = product.name.toLowerCase().includes(query);
            const barcodeMatch = product.barcode.toLowerCase().includes(query);
            return nameMatch || barcodeMatch;
        });

        currentPage = 1;
        displayPaginatedProducts(filtered);
    });

    function fetchViewMode(){
        fetch('/salespos/viewMode/', {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) {
                Swal.fire({
                    icon: 'error',
                    title: 'Erreur',
                    text: data.error,
                });
                return;
            }
            fetchCart();
        })
        .catch(error => {
            console.error('Erreur lors du fetch:', error);
            Swal.fire({
                icon: 'error',
                title: 'Erreur réseau',
                text: 'Une erreur est survenue lors de la communication avec le serveur.',
            });
        });
    }

    function formatPhoneNumber(phone) {
        if (!phone) return '';
        
        // On s'assure que c'est une chaîne numérique propre
        phone = phone.toString().replace(/\D/g, '');

        // Si le numéro a exactement 7 chiffres
        if (phone.length === 7) {
            return `+269 ${phone.slice(0, 3)} ${phone.slice(3, 5)} ${phone.slice(5, 7)}`;
        }

        // Sinon on retourne le numéro brut (ou tu peux gérer d'autres cas)
        return phone;
    }

});

function showAlertStock() {
    fetch("/alertstock/view/")
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                Swal.fire({
                    title: data.title,
                    text: data.message,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Continuer les rappels',
                    cancelButtonText: 'Ne plus rappeler',
                    allowOutsideClick: false,
                    customClass: {
                        confirmButton: 'custom-confirm',
                        cancelButton: 'custom-cancel',
                        title: 'custom-title',
                        text: 'custom-text',
                    },
                }).then((result) => {
                    if (!result.isConfirmed) {
                        // Supprimer l'alerte
                        fetch(`/alertstock/dismiss/${data.id}/`, {
                            method: 'POST'
                        }).then(() => {
                            showAlertStock(); // Afficher la suivante
                        });
                    } else {
                        showAlertStock(); // Afficher la suivante
                    }
                });
            }
        })
        .catch(error => {
            console.error("Erreur lors du chargement des alertes :", error);
        });
}

// Démarrer automatiquement après chargement de la page (optionnel)
window.onload = function() {
    showAlertStock();
};