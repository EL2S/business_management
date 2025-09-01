$(document).ready(function() {
    var table = $('#categories-list').DataTable({
        paging: true,
        searching: true,
        ordering: true,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ catégories",
            infoEmpty: "Aucune catégorie disponible",
            zeroRecords: "Aucune catégorie trouvée",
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
    const categoriesList = document.querySelector('#categories-list');

    if (categoriesList) {
        categoriesList.addEventListener('click', function(event) {
            const deleteBtn = event.target.closest('.delete');

            if (deleteBtn) {
                const categoryId = deleteBtn.getAttribute('data-id');

                Swal.fire({
                    title: 'Êtes-vous sûr(e) de vouloir supprimer cette catégorie ?',
                    text: "Vous ne pourrez pas revenir en arrière !",
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonText: 'Oui, supprimez-la !',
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
                            title: 'Catégorie supprimée !',
                            text: 'La catégorie a été supprimée avec succès.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: {
                                confirmButton: 'custom-confirm',
                                title: 'custom-title',
                                text: 'custom-text',
                            }
                        }).then(() => {
                            window.location.href = `/category/${categoryId}/delete/`;
                        });
                    } else if (result.dismiss === Swal.DismissReason.cancel) {
                        Swal.fire({
                            icon: 'error',
                            title: 'Suppression annulée',
                            text: 'Aucune modification n\'a été apportée à la catégorie.',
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