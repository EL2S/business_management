document.addEventListener("DOMContentLoaded", function () {
    const subcategoriesList = document.querySelector('#subcategories-list');
    const productCard = document.getElementById("product-card");
    const titleSubCategory = document.getElementById("title-subcategory");
    const productsList = document.querySelector('#products-list');
    let currentSubCategory = null;
    if(subcategoriesList){
        productCard.classList.add('d-none');
        subcategoriesList.addEventListener('click', async function(event) {
            const trBtn = event.target.closest('.subcategory-name');
            if(trBtn){
                const subcategory = trBtn.getAttribute('data-subcategory');
                const category = trBtn.getAttribute('data-category');
                const store = trBtn.getAttribute('data-store');
                if (currentSubCategory !== subcategory) {
                    currentSubCategory = subcategory;
                    productCard.classList.remove('d-none');
                    trBtn.classList.add('active');
                    titleSubCategory.innerText = `Bénéfice réalisé par rapport au Sous-catégorie ${currentSubCategory}`;
                    getProfitProducts(store,category,subcategory);
                } else {
                    currentSubCategory = null;
                    productCard.classList.add('d-none');
                    trBtn.classList.remove('active');
                    titleSubCategory.innerText = ``;
                }
            }
        });
    }

    function getProfitProducts(selectedStore = null,selectedCategory = null,selectedSubCategory = null){
        fetch(`/dashboard/profit/${selectedStore}/${selectedCategory}/${selectedSubCategory}/product/`, {
            method: 'GET'
        })
        .then(response => response.json())
        .then(data => {
            productsList.innerHTML = ``;
            data.storeprofits.forEach(profit => {
                const tr = document.createElement('tr');
                const product = document.createElement('td');
                product.classList.add('table-td');
                product.innerText = `${profit.product}`;
                tr.appendChild(product);
                const revenue = document.createElement('td');
                revenue.classList.add('table-td');
                revenue.innerText = `${profit.revenue} KMF`;
                tr.appendChild(revenue);
                const pr = document.createElement('td');
                pr.classList.add('table-td');
                pr.innerText = `${profit.profit} KMF`;
                tr.appendChild(pr);
                const action = document.createElement('td');
                action.classList.add('table-td');
                action.innerText = ``;
                tr.appendChild(action);
                productsList.appendChild(tr);
            });
        })
        .catch(error => console.error("Erreur lors de la récupération des bénéfices:", error));
    }
});