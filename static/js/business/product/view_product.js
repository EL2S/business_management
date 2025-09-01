$(document).ready(function() {
    $('#products-list').DataTable({
        paging: true,
        searching: true,
        ordering: true,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ produits",
            infoEmpty: "Aucun produit trouvé",
            zeroRecords: "Aucun produit trouvé",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    $('#search').on('keyup', function() {
        $('#products-list').DataTable().search($(this).val()).draw();
    });
});

document.addEventListener("DOMContentLoaded", function () {
    document.querySelector('#products-list').addEventListener('click', function(event) {
        const deleteButton = event.target.closest('.delete');  // remonte au parent .delete
        if (deleteButton) {
            const productId = deleteButton.getAttribute('data-id');
            Swal.fire({
                title: 'Êtes-vous sûr(e) de vouloir supprimer ce produit ?',
                text: 'Vous ne pourrez pas revenir en arrière !',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Oui, supprimez-le !',
                cancelButtonText: 'Non, annulez !',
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
                        title: 'Produit supprimé !',
                        text: 'Le produit a été supprimé avec succès.',
                        showConfirmButton: true,
                        confirmButtonText: 'OK',
                        customClass: {
                            confirmButton: 'custom-confirm'
                        }
                    }).then(() => {
                        window.location.href = `/product/${productId}/delete/`;
                    });
                } else if (result.dismiss === Swal.DismissReason.cancel) {
                    Swal.fire({
                        icon: 'error',
                        title: 'Suppression annulée',
                        text: 'Aucune modification n\'a été apportée au produit.',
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