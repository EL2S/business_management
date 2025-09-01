document.addEventListener("DOMContentLoaded", function () {
    const returnType = document.getElementById('return_type');
    const reference = document.getElementById('reference');
    const total_amount = document.getElementById('total_amount');
    const refund_amount = document.getElementById('refund_amount');
    const store = document.getElementById('store');

    function toggleFormFields() {
        reference.value = "";
        total_amount.value = "";
        refund_amount.value = "";
    }

    returnType.addEventListener('change', () => {
        toggleFormFields();
    });

    function getTotalAndRefundAmount(inputReference = null,selectedReturnType = null, selectedStore = null){
        const reference = inputReference;
        const return_type = selectedReturnType;
        const store_id = selectedStore;
        fetch(`/productreturn/total/refund/amount/?reference=${encodeURIComponent(reference)}&return_type=${encodeURIComponent(return_type)}&store_id=${encodeURIComponent(store_id)}`, {
            method: "GET",
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': '{{ csrf_token }}'
            },
        })
        .then(response => response.json())
        .then(data => {
            total_amount.value = '';
            refund_amount.value = '';
            if (data.success){
                total_amount.value = data.total_amount;
                refund_amount.value = data.refund_amount;
            }
        })
        .catch(error => console.error("Erreur lors de la récupération du montant total concerné et montant remboursé:", error));
    }
    reference.addEventListener('input', () => {
        getTotalAndRefundAmount(reference.value,returnType.value,store.value);
    });
});