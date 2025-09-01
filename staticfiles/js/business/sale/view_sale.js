$(document).ready(function() {
    var table = $('#sales-list').DataTable({
        paging: true,
        searching: true,
        ordering: true,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ ventes",
            infoEmpty: "Aucune vente disponible",
            zeroRecords: "Aucune vente trouvée",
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