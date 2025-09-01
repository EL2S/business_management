$(document).ready(function() {
    var table = $('#items-list').DataTable({
        paging: true,
        searching: true,
        ordering: true,
        info: true,
        pageLength: 11,
        lengthChange: false,
        language: {
            info: "Affichage de _START_ à _END_ sur _TOTAL_ articles",
            infoEmpty: "Aucune article disponible",
            zeroRecords: "Aucune article trouvée",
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
