document.addEventListener("DOMContentLoaded", function () {

    document.getElementById('photo-frame').addEventListener('click', function() {
        // Ouvre le sélecteur de fichiers lorsqu'on clique sur le cadre
        document.getElementById('file-input').click();
    });

    document.getElementById('file-input').addEventListener('change', function(event) {
        // Si un fichier est sélectionné
        const file = event.target.files[0];
        
        if (file && file.type.startsWith('image/')) {
            // Créer un objet URL pour l'image
            const reader = new FileReader();
            reader.onload = function(e) {
                // Récupérer la balise <img> déjà présente
                const img = document.getElementById('selected-image');
                img.src = e.target.result; // Affecter l'URL de l'image à la balise <img>
                img.style.display = 'block'; // Rendre l'image visible
            };
            reader.readAsDataURL(file); 
        } else {
            alert('Veuillez sélectionner un fichier image.');
        }
    });  
    function updateSubCatecory(){
        subCategory = document.getElementById('subcategory');
        category = document.getElementById('category');
        old_subcategory = document.getElementById('old_subcategory');
        fetch(`/get-subcategory/`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRFToken": document.querySelector('[name=csrfmiddlewaretoken]').value
                },
                body: JSON.stringify({ category: category.value })
            })
            .then(response => {
                return response.json();
            })
            .then(data => {
                subCategory.innerHTML = "";
                data.forEach((subcategory, index) => {
                    const option = document.createElement('option');
                    option.value = subcategory.id;
                    option.textContent = subcategory.name;
                    subCategory.appendChild(option);
                });
                subCategory.value = old_subcategory.value;
            })
            .catch(error => console.error("Erreur lors de la récupération des informations des sous-catégories:", error));
    }
    updateSubCatecory();
    category.addEventListener('change', function() {
        updateSubCatecory();
    });
});

