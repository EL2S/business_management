$(document).ready(function() {
    $('#productreturns-list').DataTable({
        paging: true,
        searching: true,
        ordering: true,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ products returns",
            infoEmpty: "Aucun product return trouvé",
            zeroRecords: "Aucun product return trouvé",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    $('#search').on('keyup', function() {
        $('#productreturns-list').DataTable().search($(this).val()).draw();
    });
});

document.addEventListener("DOMContentLoaded", function () {
    const productreturnsList = document.querySelector('#productreturns-list');

    if (productreturnsList) {
        productreturnsList.addEventListener('click', function (event) {
            const deleteBtn = event.target.closest('.delete');

            if (deleteBtn) {
                const productreturnId = deleteBtn.getAttribute('data-id');

                Swal.fire({
                    title: 'Confirmer la suppression',
                    text: "Souhaitez-vous vraiment supprimer ce retour de commande ou de vente ? Cette action est irréversible.",
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Oui, supprimer',
                    cancelButtonText: 'Non, annuler',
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
                            title: 'Suppression réussie',
                            text: 'Le retour a été supprimé avec succès.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: {
                                confirmButton: 'custom-confirm',
                                title: 'custom-title',
                                text: 'custom-text',
                            }
                        }).then(() => {
                            window.location.href = `/productreturn/${productreturnId}/delete/`;
                        });
                    } else if (result.dismiss === Swal.DismissReason.cancel) {
                        Swal.fire({
                            icon: 'info',
                            title: 'Suppression annulée',
                            text: 'Aucun changement n’a été effectué.',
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