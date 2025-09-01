$(document).ready(function() {
    var table = $('#orders-list').DataTable({
        paging: true,
        searching: true,
        ordering: true,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ commandes",
            infoEmpty: "Aucune commande disponible",
            zeroRecords: "Aucune commande trouvée",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    // Liaison du champ de recherche
    $('#search').on('keyup', function() {
        table.search($(this).val()).draw();
    });
});

document.addEventListener("DOMContentLoaded", function () {
    const ordersList = document.querySelector('#orders-list');
    const btnToPrint = document.querySelector('#btn-to-print');
    let currentOrderId = null;

    if (ordersList) {
        ordersList.addEventListener('click', async function(event) {
            const toprintBtn = event.target.closest('.to-print');

            if (toprintBtn) {
                const orderId = toprintBtn.getAttribute('data-order_id');

                if (btnToPrint.classList.contains('d-none') || currentOrderId !== orderId) {
                    // Afficher et mettre à jour le bouton
                    currentOrderId = orderId;
                    btnToPrint.dataset.order_id = orderId;
                    btnToPrint.classList.remove('d-none');
                    toprintBtn.classList.add('active');
                } else {
                    // On reclique sur le même bouton => cacher
                    currentOrderId = null;
                    btnToPrint.classList.add('d-none');
                    delete btnToPrint.dataset.order_id;
                    toprintBtn.classList.remove('active');
                }
            }

            const completedBtn = event.target.closest('.completed');

            if (completedBtn) {
                // On reclique sur le même bouton => cacher
                currentOrderId = null;
                btnToPrint.classList.add('d-none');
                delete btnToPrint.dataset.order_id;
                toprintBtn.classList.remove('active');
                const orderId = completedBtn.getAttribute('data-id');
                const isCompleted = completedBtn.getAttribute('data-iscompleted');
                const depositAmount = parseFloat(completedBtn.getAttribute('data-depositamount')) || 0;
                const sellingPrice = parseFloat(completedBtn.getAttribute('data-sellingprice')) || 0;
                const quantity = parseFloat(completedBtn.getAttribute('data-quantity')) || 0;

                const totalAmount = sellingPrice * quantity;

                if (isCompleted === "True") {
                    Swal.fire({
                        icon: 'info',
                        title: 'Commande complétée',
                        text: 'Cette commande est déjà complétée, vous ne pouvez plus la modifier.',
                    });
                    return;
                }

                const { value: formValues } = await Swal.fire({
                    title: 'Compléter le paiement',
                    html:`
                        <div class="order-form">
                            <div class="form-group">
                                <label for="deposit_amount">Montant de l'acompte</label>
                                <input type="number" name="deposit_amount" step="0.01" id="deposit_amount" class="form-control" readonly value="${depositAmount}" autocomplete="off">
                            </div>
                            <div class="form-group">
                                <label for="total">Montant total</label>
                                <input type="number" name="total" step="0.01" id="total" class="form-control" readonly value="${totalAmount}" autocomplete="off">
                            </div>
                            <div class="form-group">
                                <label for="payment">Montant à payer maintenant</label>
                                <input type="number" name="payment" step="0.01" id="payment" class="form-control" required autocomplete="off">
                            </div>
                        </div>
                    `,
                    focusConfirm: false,
                    preConfirm: () => {
                        const paymentNow = parseFloat(document.getElementById('payment').value) || 0;
                        const calculated = depositAmount + paymentNow;

                        if (calculated !== totalAmount) {
                            Swal.showValidationMessage(
                                `Le montant total (${calculated}) ne correspond pas au total attendu (${totalAmount}).`
                            );
                            return false;
                        }

                        return {
                            paymentNow: paymentNow,
                            total: totalAmount
                        };
                    },
                    showCancelButton: true,
                    confirmButtonText: 'Valider',
                    cancelButtonText: 'Annuler',
                });

                if (formValues) {
                    fetch(`/order/completed/?payment=${encodeURIComponent(formValues.paymentNow)}&order_id=${encodeURIComponent(orderId)}`, {
                        method: 'GET'
                    })
                    .then(response => response.json())
                    .then(data => {
                        if (data.success) {
                            Swal.fire({
                                icon: 'success',
                                title: 'Paiement validé',
                                text: `Le paiement de ${data.payment} a été accepté.`,
                            }).then(() => {
                                location.reload(); 
                            });
                        } else {
                            Swal.fire('Erreur', data.message || 'Une erreur est survenue', 'error');
                        }
                    })
                    .catch(error => {
                        Swal.fire('Erreur', 'Une erreur est survenue lors de la requête.', 'error');
                    });
                }
            }

            const deleteBtn = event.target.closest('.delete');

            if (deleteBtn) {
                currentOrderId = null;
                btnToPrint.classList.add('d-none');
                delete btnToPrint.dataset.order_id;
                toprintBtn.classList.remove('active');
                const orderId = deleteBtn.getAttribute('data-id');
                const isCompleted = deleteBtn.getAttribute('data-iscompleted'); // Corrigé ici

                if (isCompleted === "True") {
                    Swal.fire({
                        icon: 'info',
                        title: 'Commande déjà complétée',
                        text: 'Cette commande est déjà complétée, vous ne pouvez plus la supprimer.',
                        confirmButtonText: 'OK',
                        customClass: {
                            confirmButton: 'custom-confirm',
                            title: 'custom-title',
                            text: 'custom-text',
                        }
                    });
                    return;
                }

                Swal.fire({
                    title: 'Êtes-vous sûr de vouloir supprimer cette commande ?',
                    text: "Cette action est irréversible.",
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Oui, supprimer',
                    cancelButtonText: 'Annuler',
                    reverseButtons: true,
                    customClass: {
                        confirmButton: 'custom-confirm',
                        cancelButton: 'custom-cancel',
                        title: 'custom-title',
                        text: 'custom-text',
                    }
                }).then((result) => {
                    if (result.isConfirmed) {
                        Swal.fire({
                            icon: 'success',
                            title: 'Commande supprimée',
                            text: 'La commande a été supprimée avec succès.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: {
                                confirmButton: 'custom-confirm',
                                title: 'custom-title',
                                text: 'custom-text',
                            }
                        }).then(() => {
                            window.location.href = `/order/${orderId}/delete/`;
                        });
                    } else if (result.dismiss === Swal.DismissReason.cancel) {
                        Swal.fire({
                            icon: 'info',
                            title: 'Suppression annulée',
                            text: 'Aucune modification n’a été apportée à la commande.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: {
                                confirmButton: 'custom-confirm',
                                title: 'custom-title',
                                text: 'custom-text',
                            }
                        });
                    }
                });
            }

            const changeBtn = event.target.closest('.change');

            if (changeBtn) {
                currentOrderId = null;
                btnToPrint.classList.add('d-none');
                delete btnToPrint.dataset.order_id;
                toprintBtn.classList.remove('active');
                Swal.fire({
                    icon: 'info',
                    title: 'Commande déjà complétée',
                    text: 'Cette commande est déjà complétée, vous ne pouvez plus la modifier.',
                    confirmButtonText: 'OK',
                    customClass: {
                        confirmButton: 'custom-confirm',
                        title: 'custom-title',
                        text: 'custom-text',
                    }
                });
            }
        });
    }

    if (btnToPrint) {
        btnToPrint.addEventListener('click', function () {
            const orderId = btnToPrint.dataset.order_id;
            if (orderId) {
                toPrint(orderId);
            }
        });
    }

    function toPrint(orderId) {
        fetch(`/order/${orderId}/to-print/`, {
            method: 'GET'
        })
            .then(response => response.json())
            .then(data => {
                if (data.error) {
                    alert(data.error);
                    return;
                }

                const {
                    client,
                    store,
                    reference,
                    ordered_at,
                    product_name,
                    selling_price,
                    quantity,
                    deposit_amount,
                    is_completed,
                    total,
                    remaining
                } = data;

                let html = `
                    <html>
                        <head>
                            <title>Facture de commande</title>
                            <style>
                                body {
                                font-family: 'Arial', sans-serif;
                                background-color: #fefdf9;
                                color: #000;
                                margin: 0;
                                padding: 40px;
                                position: relative;
                                height: 100%;
                            }
                            .header {
                                display: flex;
                                align-items: flex-start;
                                justify-items: flex-start;
                                justify-content: flex-start;
                                flex-direction: column;
                                margin-bottom: 20px;
                            }
                            .image-logo{
                                width: 450px;
                                height: 200px;
                            }
                            .image-logo img{
                                width: 100%;
                                height: 100%;
                            }
                            .header h1 {
                                font-size: 48px;
                                font-weight: bold;
                                margin: 0;
                            }
                            .info, .attention {
                                font-size: 14px;
                                line-height: 1.6;
                            }
                            .info b, .attention b {
                                display: block;
                                margin-bottom: 5px;
                            }
                            .info p, .attention p {
                                margin-bottom: -15px;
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
                                margin-top: 25px;
                            }
                            th, td {
                                border: 2px solid #000;
                                padding: 12px;
                                text-align: center;
                            }
                            th {
                                background-color: #000;
                                color: #fff;
                                font-size: 14px;
                            }
                            td {
                                font-size: 14px;
                            }
                            .totals {
                                margin-top: 20px;
                                text-align: right;
                                font-size: 16px;
                            }
                            .totals p {
                                margin: 5px 0;
                            }
                            .total-bold {
                                background-color: #000;
                                color: #fff;
                                font-size: 18px;
                                font-weight: bold;
                                padding: 10px;
                                display: inline-block;
                            }
                            </style>
                        </head>
                        <body>
                            <div class="header">
                                <div class="image-logo">
                                    <img src="/static/img/logo/logo.png">
                                </div>
                                <div style="margin-top: 15px;">
                                    <h1>COMMANDE</h1>
                                    <div class="badge">Référence : ${reference}</div>
                                    <div class="badge">Date : Le ${ordered_at}</div>
                                </div>
                            </div>

                            <div style="display: flex; justify-content: space-between;">
                                ${store ? `
                                    <div class="info">
                                        <b style="text-transform: uppercase;">${store.name}</b>
                                        <p>${store.location}</p>
                                        <p>R : ${store.registration_number}</p>
                                        <p>Tél : ${store.phone}</p>
                                        <p>${store.email}</p>
                                    </div>
                                ` : ''}
                                ${client ? `
                                    <div class="attention">
                                        <b>À L’ATTENTION DE</b>
                                        <p>${client.first_name} ${client.last_name}</p>
                                        <p>${client.phone}</p>
                                    </div>
                                ` : ''}                        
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
                                <tbody>
                                    <tr>
                                        <td style="text-align: left;">${product_name}</td>
                                        <td>${selling_price} KMF</td>
                                        <td>${quantity}</td>
                                        <td>${total} KMF</td>
                                    </tr>
                                </tbody>
                            </table>

                            <div class="totals">
                                <p><strong>Montant total :</strong> ${total} KMF</p>
                                <p><strong>Acompte versé :</strong> ${deposit_amount} KMF</p>
                                <p class="total-bold">Montant restant : ${remaining} KMF</p>
                            </div>

                            ${!is_completed ? `
                                <div style="position: absolute; bottom: 10px; right: 40px;">
                                    <p style="font-size: 15px;"><strong>Le reste du paiement sera réglé à la livraison du produit.</strong></p>
                                </div>
                            ` : ''}
                        </body>
                    </html>`;

                const printWindow = window.open();
                printWindow.document.open();
                printWindow.document.write(html);
                printWindow.document.close();
                printWindow.focus();
                printWindow.print();
                printWindow.close();
                // Réinitialiser l'état après impression
                currentOrderId = null;
                btnToPrint.classList.add('d-none');
                delete btnToPrint.dataset.order_id;
                document.querySelector('.to-print.active')?.classList.remove('active');
            })
            .catch(error => {
                console.error('Erreur lors du fetch:', error);
            });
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
            } else {
                console.log("✅ Toutes les alertes ont été traitées.");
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