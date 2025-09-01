document.addEventListener("DOMContentLoaded", function () {
    const productList = document.getElementById("product");
    const btnProduct = document.getElementById("add-product");
    const btnClient = document.getElementById("add-client");
    const clientList = document.getElementById("client");
    const productName = document.getElementById("product_name");
    const clientId = document.getElementById("client_id");
    const btnupdateClient = document.getElementById("update-client");
    const categoryList = document.getElementById("category");
    const btnCategory = document.getElementById("add-category");
    const btnSubCategory = document.getElementById("add-subcategory");
    const subCategoryList = document.getElementById("subcategory");
    const categoryId = document.getElementById("category_id");
    const subcategoryId = document.getElementById("subcategory_id");

    function getCategory(selectedCategory = categoryId.value) {
        fetch("/order/category/", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": document.querySelector('[name=csrfmiddlewaretoken]').value
            },
        })
        .then(response => response.json())
        .then(data => {
            categoryList.innerHTML = `<option selected disabled value="">---- Veuillez sélectionner une catégorie ----</option>`;
            data.categories.forEach(category => {
                const option = document.createElement('option');
                option.value = category.id;
                option.textContent = category.name;
                categoryList.appendChild(option);
            });
            if (selectedCategory) {
                categoryList.value = selectedCategory;
                getSubCategory(selectedCategory);
            }
        })
        .catch(error => console.error("Erreur lors de la récupération des catégories:", error));
    }
    getCategory();

    function getSubCategory(selectedCategory = categoryId.value,selectedSubCategory = subcategoryId.value) {
        fetch(`/order/subcategory/${selectedCategory}/`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": document.querySelector('[name=csrfmiddlewaretoken]').value
            },
        })
        .then(response => response.json())
        .then(data => {
            subCategoryList.innerHTML = `<option selected disabled value="">---- Veuillez sélectionner une sous-catégorie ----</option>`;
            data.subcategories.forEach(subcategory => {
                const option = document.createElement('option');
                option.value = subcategory.id;
                option.textContent = subcategory.name;
                subCategoryList.appendChild(option);
            });
            if (selectedSubCategory) {
                subCategoryList.value = selectedSubCategory;
            }
        })
        .catch(error => console.error("Erreur lors de la récupération des sous-catégories:", error));
    }
    categoryList.addEventListener('change', function () {
        const selectedCategory = categoryList.value;
        getSubCategory(selectedCategory);
    });

    function addCategory() {
        Swal.fire({
            title: 'Saisir les informations du catégorie',
            html: `
                <div class="order-form">
                    <div class="form-group">
                        <label for="category_name">Nom du catégorie</label>
                        <input type="text" name="category_name" id="category_name" class="form-control" required autocomplete="off">
                    </div>
                    <fieldset class="subcategory-fieldset" id="subcategory-fieldset" style="display:none;width: 100%;">
                        <legend><strong>Sous-catégories</strong></legend>
                        <div id="list-subcategory" class="subcategory mt-2"></div>
                    </fieldset>
                    <div class="form-group mt-2">
                        <button type="button" class="btn btn-outline-primary btn-sm" id="add-btn-subcategory">+ Ajouter une sous-catégorie</button>
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Valider',
            cancelButtonText: 'Annuler',
            willOpen: () => {
                const subcategoryFieldSet = document.getElementById('subcategory-fieldset');
                const subcategoryDiv = document.getElementById('list-subcategory');
                const btnAddSubCategory = document.getElementById('add-btn-subcategory');

                btnAddSubCategory.addEventListener('click', function (e) {
                    e.preventDefault();

                    subcategoryFieldSet.style.display = "block";

                    const newSubcategory = document.createElement("div");
                    newSubcategory.classList.add("form-group", "mt-2", "clear-icon");

                    newSubcategory.innerHTML = `
                        <label style="display: block; margin-bottom: 5px;">Nom de la sous-catégorie</label>
                        <div style="position: relative; width: 100%;">
                            <input type="text" name="subcategory[]" required autocomplete="off"
                                style="
                                    width: 100%;
                                    height: 30px;
                                    padding-right: 30px;
                                    padding-left: 10px;
                                    color: black;
                                    font-size: 12px;
                                    font-family: 'Inter', sans-serif;
                                    font-weight: 400;
                                    border: 1px solid #ccc;
                                    border-radius: 4px;
                                    box-sizing: border-box;
                                ">
                            <img src="/static/img/icons/bootstrap-icons-1.13.1/x-circle.svg"
                                alt="Supprimer"
                                class="input-icon"
                                style="
                                    position: absolute;
                                    right: 8px;
                                    top: 50%;
                                    transform: translateY(-50%);
                                    width: 14px;
                                    height: 14px;
                                    cursor: pointer;
                                    opacity: 0.6;
                                ">
                        </div>
                    `;
                    subcategoryDiv.appendChild(newSubcategory);

                    const inputField = newSubcategory.querySelector("input");
                    const clearButton = newSubcategory.querySelector(".input-icon");

                    clearButton.addEventListener("click", function () {
                        inputField.value = "";
                        newSubcategory.remove();

                        if (subcategoryDiv.children.length === 0) {
                            subcategoryFieldSet.style.display = "none";
                        }
                    });
                });
            },
            preConfirm: () => {
                const categoryName = document.getElementById('category_name').value.trim();
                if (!categoryName) {
                    Swal.showValidationMessage('Veuillez entrer un nom de catégorie.');
                    return false;
                }

                const subcategoryInputs = document.querySelectorAll('input[name="subcategory[]"]');
                const subcategories = Array.from(subcategoryInputs).map(input => input.value.trim()).filter(val => val !== "");

                return {
                    categoryName,
                    subcategories
                };
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const { categoryName, subcategories } = result.value;

                fetch(`/order/category/add/`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRFToken': document.querySelector('[name=csrfmiddlewaretoken]').value
                    },
                    body: JSON.stringify({
                        category_name: categoryName,
                        subcategories: subcategories
                    })
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        Swal.fire('Catégorie ajoutée avec succès !', '', 'success').then(() => {
                            getCategory(data.id);
                        });
                    } else {
                        Swal.fire('Erreur', data.message || 'Une erreur est survenue', 'error');
                    }
                })
                .catch(() => {
                    Swal.fire('Erreur', 'Impossible de contacter le serveur.', 'error');
                });
            }
        });
    }

    btnCategory.addEventListener('click', addCategory);

    function addSubCategory() {
        Swal.fire({
            title: 'Saisir les informations du sous-catégorie ',
            html: `
                <div class="order-form">
                    <div class="form-group">
                        <label for="subcategory_name">Nom du sous-catégorie</label>
                        <input type="text" name="subcategory_name" id="subcategory_name" class="form-control" required autocomplete="off">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Valider',
            cancelButtonText: 'Annuler',
            preConfirm: () => {
                const subcategoryName = document.getElementById('subcategory_name').value.trim();
                const selectedCategory = document.getElementById('category').value.trim();
                if (!selectedCategory) {
                    Swal.showValidationMessage('Veuillez selectionnez un catégorie.');
                    return false;
                }
                if (!subcategoryName) {
                    Swal.showValidationMessage('Veuillez entrer un nom du sous-catégorie.');
                    return false;
                }
                return {
                    subcategoryName,
                    selectedCategory
                };
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const { subcategoryName, selectedCategory } = result.value;
                fetch(`/order/subcategory/add/?subcategory_name=${encodeURIComponent(subcategoryName)}&category_id=${encodeURIComponent(selectedCategory)}`, {
                    method: 'GET'
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        Swal.fire('Sous-catégorie ajouté avec succès !', '', 'success').then(() => {
                            getSubCategory(selectedCategory,data.subcategory_id);
                        });
                    } else {
                        Swal.fire('Erreur', data.message || 'Une erreur est survenue', 'error');
                    }
                });
            }
        });
    }
    btnSubCategory.addEventListener('click', addSubCategory);
    
    function getProduct(selectedProduct = productName.value) {
        fetch("/order/product/", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": document.querySelector('[name=csrfmiddlewaretoken]').value
            },
        })
        .then(response => response.json())
        .then(data => {
            productList.innerHTML = `<option selected disabled value="">---- Veuillez sélectionner un produit ----</option>`;
            data.products.forEach(product => {
                const option = document.createElement('option');
                option.value = product.name;
                option.textContent = product.name;
                productList.appendChild(option);
            });
            if (selectedProduct) {
                productList.value = selectedProduct;
            }
        })
        .catch(error => console.error("Erreur lors de la récupération des produits:", error));
    }

    function getClient(selectedClient = clientId.value) {
        fetch("/order/client/", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": document.querySelector('[name=csrfmiddlewaretoken]').value
            },
        })
        .then(response => response.json())
        .then(data => {
            clientList.innerHTML = `<option selected disabled value="">---- Veuillez sélectionner un client ----</option>`;
            data.clients.forEach(client => {
                const option = document.createElement('option');
                option.value = client.id;
                option.textContent = `${client.first_name} ${client.last_name} (${client.phone})`;
                clientList.appendChild(option);
            });
            if (selectedClient) {
                clientList.value = selectedClient;
            }
            getFirstNameLastNamePhone();
        })
        .catch(error => console.error("Erreur lors de la récupération des clients:", error));
    }

    function addProduct() {
        Swal.fire({
            title: 'Saisir les informations du produit',
            html: `
                <div class="order-form">
                    <div class="form-group">
                        <label for="product_name">Nom du produit</label>
                        <input type="text" name="product_name" id="product_name" class="form-control" required autocomplete="off">
                    </div>
                </div>
            `,
            showCancelButton: true,
            confirmButtonText: 'Valider',
            cancelButtonText: 'Annuler',
            preConfirm: () => {
                const productName = document.getElementById('product_name').value.trim();
                if (!productName) {
                    Swal.showValidationMessage('Veuillez entrer un nom du produit.');
                    return false;
                }
                return productName;
            }
        }).then((result) => {
            if (result.isConfirmed) {
                const productName = result.value;
                fetch(`/order/product/add/?product_name=${encodeURIComponent(productName)}`, {
                    method: 'GET'
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        Swal.fire('Produit ajouté avec succès !', '', 'success').then(() => {
                            getProduct(data.product_name);
                        });
                    } else {
                        Swal.fire('Erreur', data.message || 'Une erreur est survenue', 'error');
                    }
                });
            }
        });
    }

    function addClient() {
        Swal.fire({
            title: 'Saisir les informations du client',
            html: `
                <form class="order-form" id="add-client-form">
                    <div class="form-group">
                        <label for="first_name">Prénom</label>
                        <input type="text" name="first_name" id="first_name" class="form-control" required autocomplete="off">
                    </div>
                    <div class="form-group">
                        <label for="last_name">Nom</label>
                        <input type="text" name="last_name" id="last_name" class="form-control" required autocomplete="off">
                    </div>
                    <div class="form-group">
                        <label for="phone">N° Téléphone</label>
                        <input type="number" name="phone" id="phone" class="form-control" required autocomplete="off">
                    </div>
                </form>
            `,
            showCancelButton: true,
            confirmButtonText: 'Valider',
            cancelButtonText: 'Annuler',
            preConfirm: () => {
                const form = document.getElementById('add-client-form');
                const formData = new FormData(form);
                const firstName = formData.get('first_name')?.trim();
                const lastName = formData.get('last_name')?.trim();
                const phone = formData.get('phone')?.trim();
                if (!firstName || !lastName || !phone) {
                    Swal.showValidationMessage('Veuillez remplir tous les champs requis.');
                    return false;
                }

                const params = new URLSearchParams();
                formData.forEach((value, key) => {
                    params.append(key, value);
                });
                return params;
            }
        }).then((result) => {
            if (result.isConfirmed && result.value) {
                const params = result.value;
                fetch(`/order/client/add/?${params.toString()}`, {
                    method: 'GET'
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        Swal.fire('Client ajouté avec succès !', '', 'success').then(() => {
                            getClient(data.client_id);
                            getFirstNameLastNamePhone();
                        });
                    } else {
                        Swal.fire('Erreur', data.message || 'Une erreur est survenue', 'error');
                    }
                })
                .catch(error => {
                    Swal.fire('Erreur', 'Une erreur est survenue lors de la requête.', 'error');
                });
            }
        });
    }

    getProduct();
    getClient();

    btnProduct.addEventListener('click', addProduct);
    btnClient.addEventListener('click', addClient);

    function getFirstNameLastNamePhone(){
        const selectedOption = clientList.options[clientList.selectedIndex];
        if (selectedOption && selectedOption.value !== "") {
            const text = selectedOption.textContent;

            // Exemple : "Jean Dupont (0700000000)"
            const match = text.match(/^(.+?)\s(.+?)\s\((.+?)\)$/);

            if (match) {
                const firstName = match[1];
                const lastName = match[2];
                const phoneNumber = match[3];

                full_name.value = `${firstName} ${lastName}`;
                phone.value = phoneNumber;
            }
        } else {
            // Si aucun client sélectionné, vider les champs
            full_name.value = "";
            phone.value = "";
        }
    }
    clientList.addEventListener('change', function () {
        getFirstNameLastNamePhone();
    });

    function updateClient() {
        const selectedOption = clientList.options[clientList.selectedIndex];
        let first_name = '';
        let last_name = '';
        let phone = '';
        let client_id = '';
        if (selectedOption && selectedOption.value !== "") {
            const text = selectedOption.textContent;

            // Exemple : "Jean Dupont (0700000000)"
            const match = text.match(/^(.+?)\s(.+?)\s\((.+?)\)$/);

            if (match) {
                first_name = match[1];
                last_name = match[2];
                phone = match[3];
                client_id = selectedOption.value;
            }
        }
        Swal.fire({
            title: 'Saisir les informations du client',
            html: `
                <form class="order-form" id="update-client-form">
                <input type="hidden" name="client_id" id="client_id" value="${client_id}">
                    <div class="form-group">
                        <label for="first_name">Prénom</label>
                        <input type="text" name="first_name" id="first_name" class="form-control" required autocomplete="off" value="${first_name}">
                    </div>
                    <div class="form-group">
                        <label for="last_name">Nom</label>
                        <input type="text" name="last_name" id="last_name" class="form-control" required autocomplete="off" value="${last_name}">
                    </div>
                    <div class="form-group">
                        <label for="phone">N° Téléphone</label>
                        <input type="number" name="phone" id="phone" class="form-control" required autocomplete="off" value="${phone}">
                    </div>
                </form>
            `,
            showCancelButton: true,
            confirmButtonText: 'Valider',
            cancelButtonText: 'Annuler',
            preConfirm: () => {
                const form = document.getElementById('update-client-form');
                const formData = new FormData(form);
                const firstName = formData.get('first_name')?.trim();
                const lastName = formData.get('last_name')?.trim();
                const phone = formData.get('phone')?.trim();
                const clientId = formData.get('client_id');
                if (!clientId || !firstName || !lastName || !phone) {
                    Swal.showValidationMessage('Veuillez remplir tous les champs requis.');
                    return false;
                }

                const params = new URLSearchParams();
                formData.forEach((value, key) => {
                    params.append(key, value);
                });
                return params;
            }
        }).then((result) => {
            if (result.isConfirmed && result.value) {
                const params = result.value;
                fetch(`/order/client/change/?${params.toString()}`, {
                    method: 'GET'
                })
                .then(response => response.json())
                .then(data => {
                    if (data.success) {
                        Swal.fire('Client modifier avec succès !', '', 'success').then(() => {
                            getClient(data.client_id);
                            getFirstNameLastNamePhone();
                        });
                    } else {
                        Swal.fire('Erreur', data.message || 'Une erreur est survenue', 'error');
                    }
                })
                .catch(error => {
                    Swal.fire('Erreur', 'Une erreur est survenue lors de la requête.', 'error');
                });
            }
        });
    }
    btnupdateClient.addEventListener('click', updateClient);

});
