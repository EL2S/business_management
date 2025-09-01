document.addEventListener("DOMContentLoaded", function () {
    const movementType = document.getElementById('movement_type');
    const store = document.getElementById('store');
    const stock_alert = document.getElementById('stock_alert');
    const purchase_price = document.getElementById('purchase_price');
    const storeDiv = document.getElementById('store-div');
    const product = document.getElementById('product');
    const purchasePriceDiv = document.getElementById('purchase_price-div');
    const stockAlertDiv = document.getElementById('stock_alert-div');
    const transportCostDiv = document.getElementById('transport_cost-div');
    const customsDutyDiv = document.getElementById('customs_duty-div');
    const transport_cost = document.getElementById('transport_cost');
    const customs_duty = document.getElementById('customs_duty');
    const sellingPriceDiv = document.getElementById('selling_price-div');
    const selling_price = document.getElementById('selling_price');

    function vizualStore(){
        if (movementType.value === "Sortie") {
            storeDiv.style.display = "block";
            purchasePriceDiv.style.display = "none";
            stockAlertDiv.style.display = "none";
            transportCostDiv.style.display = "none";
            customsDutyDiv.style.display = "none";
            sellingPriceDiv.style.display = "none";
            store.required = true;
            purchase_price.required = false;
            stock_alert.required = false;
            transport_cost.required = false;
            customs_duty.required = false;
            stock_alert.readOnly = false;
            selling_price.required = false;
        } else {
            storeDiv.style.display = "none";
            purchasePriceDiv.style.display = "block";
            stockAlertDiv.style.display = "block";
            transportCostDiv.style.display = "block";
            customsDutyDiv.style.display = "block";
            sellingPriceDiv.style.display = "block";
            store.required = false;
            purchase_price.required = true;
            stock_alert.required = true;
            transport_cost.required = true;
            customs_duty.required = true;
            selling_price.required = true;
            getStockAlert();
        }
    }


    vizualStore();
    movementType.addEventListener('change', function() {
        vizualStore();
    });
    function getStockAlert(){
        fetch(`/get-stock-alert/`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRFToken": document.querySelector('[name=csrfmiddlewaretoken]').value
                },
                body: JSON.stringify({ product: product.value, movement_type: movementType.value, store: store.value})
            })
            .then(response => {
                return response.json();
            })
            .then(data => {
                if(data){
                    stock_alert.value = parseInt(data.stock_alert);
                    stock_alert.readOnly = false;
                }
            })
            .catch(error => console.error("Erreur lors de la récupération des informations des sous-catégories:", error));
    }
    product.addEventListener('change', function() {
        getStockAlert();
    });
});

