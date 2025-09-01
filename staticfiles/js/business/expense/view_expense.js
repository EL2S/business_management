$(document).ready(function() {
    var table = $('#expenses-list').DataTable({
        paging: true,
        searching: true, // on désactive la recherche de base
        ordering: true,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ dépenses",
            infoEmpty: "Aucun dépense trouvé",
            zeroRecords: "Aucun dépense trouvé",
            paginate: {
                previous: "Précédent",
                next: "Suivant"
            }
        }
    });

    // Liaison de ton champ de recherche
    $('#search').on('keyup', function() {
        $('#expenses-list').DataTable().search($(this).val()).draw();
    });
});

document.addEventListener("DOMContentLoaded", function () {
    const expensesList = document.querySelector('#expenses-list');

    if (expensesList) {
        expensesList.addEventListener('click', function (event) {
            const deleteBtn = event.target.closest('.delete');

            if (deleteBtn) {
                const expenseId = deleteBtn.getAttribute('data-id');

                Swal.fire({
                    title: 'Confirmer la suppression',
                    text: "Souhaitez-vous vraiment supprimer cette dépense ? Cette action est irréversible.",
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
                            text: 'La dépense a été supprimée avec succès.',
                            showConfirmButton: true,
                            confirmButtonText: 'OK',
                            customClass: {
                                confirmButton: 'custom-confirm',
                                title: 'custom-title',
                                text: 'custom-text',
                            }
                        }).then(() => {
                            window.location.href = `/expense/${expenseId}/delete/`;
                        });
                    } else if (result.dismiss === Swal.DismissReason.cancel) {
                        Swal.fire({
                            icon: 'info',
                            title: 'Suppression annulée',
                            text: 'Aucune modification n’a été effectuée.',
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