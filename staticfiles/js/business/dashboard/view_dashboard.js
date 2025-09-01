const rawDataLine = document.getElementById('formatted_monthly_sale').value;
const saleData = JSON.parse(rawDataLine);

const chartCanvasLine = document.getElementById('saleChart');
const noDataMessage = document.getElementById('noDataMessage');

if (saleData.length === 0) {
    chartCanvasLine.style.display = 'none';  // On cache le graphique
    noDataMessage.style.display = 'block'; // On affiche le message
} else {
    noDataMessage.style.display = 'none'; // On cache le message
    chartCanvasLine.style.display = 'block';  // On affiche le graphique

    new Chart(chartCanvasLine, {
        type: 'line',
        data: {
            labels: saleData.map(d => d.month),
            datasets: [{
                label: 'Ventes mensuelles',
                data: saleData.map(d => d.total_sale),
                borderColor: '#204498',
                tension: 0.4
            }]
        }
    });
}

const rawDataBar = document.getElementById('profitBar').value;
const profitData = JSON.parse(rawDataBar);

const chartCanvasBar = document.getElementById('profitBarChart');

const values = [
    profitData.total_sale,
    profitData.total_sale_profit,
    profitData.total_order_profit,
    profitData.total_order
];

new Chart(chartCanvasBar, {
    type: 'bar',
    data: {
        labels: ['T Ventes', 'P Ventes', 'P Commandes', 'T Commandes'],
        datasets: [{
            data: values,
            backgroundColor: ['#204498', '#36A2EB', '#FFCE56', '#4CAF50']
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
            y: { beginAtZero: true }
        }
    }
});

const rawDataPie = document.getElementById('revenuePie').value;
const pieData = JSON.parse(rawDataPie);

const chartCanvasPie = document.getElementById('revenuePieChart');

const valuesPie = [
    pieData.total_sale,
    pieData.total_sale_profit
];

new Chart(chartCanvasPie, {
    type: 'pie',
    data: {
        labels: ['Total Ventes', 'Profit Ventes'],
        datasets: [{
            data: valuesPie,
            backgroundColor: ['#204498', '#36A2EB']
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false
    }
});


const rawDataOrder = document.getElementById('orderData').value;
const orderData = JSON.parse(rawDataOrder);
const valuesDoughnut = [
    orderData.total_sale,
    orderData.total_sale_profit
];
const ctxOrderChart = document.getElementById('orderChart');

new Chart(ctxOrderChart, {
    type: 'doughnut',  // type différent : doughnut
    data: {
        labels: ['Total Commandes', 'Profit Commandes'],
        datasets: [{
            data: valuesDoughnut,
            backgroundColor: ['#4CAF50', '#FFCE56'],
            hoverOffset: 30
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'bottom'
            },
            tooltip: {
                callbacks: {
                    label: function(context) {
                        return `${context.label}: ${context.parsed}`;
                    }
                }
            }
        }
    }
});

document.addEventListener("DOMContentLoaded", function () {
    const profitDownload = document.getElementById('download');
    const storeJson = document.getElementById('storeJson').value;
    const stores = JSON.parse(storeJson);

    if (profitDownload) {
        profitDownload.addEventListener('click', () => {
            const storeOptions = stores.map(store => 
                `<option value="${store.id}">${store.name}</option>`
            ).join('');

            Swal.fire({
                title: 'Bénéfice réalisé',
                html: `
                    <form class="order-form" id="order-form">
                        <div class="form-group">
                            <label for="store">Entrepôt</label>
                            <select name="store" id="store" class="form-select">
                                ${storeOptions}
                            </select>
                        </div>
                        <div class="form-group">
                            <label for="start_date">Date de début</label>
                            <input type="date" name="start_date" id="start_date" class="form-control" required>
                        </div>
                        <div class="form-group">
                            <label for="end_date">Date de fin</label>
                            <input type="date" name="end_date" id="end_date" class="form-control" required>
                        </div>
                    </form>
                `,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'Oui, téléchargez-le !',
                cancelButtonText: 'Non, annulez !',
                reverseButtons: true,
                preConfirm: () => {
                    const form = document.getElementById('order-form');
                    const formData = new FormData(form);
                    const selectedStore = formData.get('store');
                    const startDate = formData.get('start_date');
                    const endDate = formData.get('end_date');

                    if (!selectedStore) {
                        Swal.showValidationMessage("Veuillez sélectionner un entrepôt.");
                        return false;
                    }
                    if (!startDate || !endDate) {
                        Swal.showValidationMessage("Veuillez sélectionner une date de début et de fin.");
                        return false;
                    }
                    return { store: selectedStore, start: startDate, end: endDate };
                }
            }).then((result) => {
                if (result.isConfirmed) {
                    const { store, start, end } = result.value;

                    Swal.fire({
                        icon: 'success',
                        title: 'Fichier excel !',
                        text: 'Le fichier a été téléchargé avec succès.',
                        showConfirmButton: true,
                        confirmButtonText: 'OK',
                        customClass: { confirmButton: 'custom-confirm' }
                    }).then(() => {
                        // Passer store_id, start_date et end_date dans l'URL
                        window.location.href = `/dashboard/store/${store}/profit/?start_date=${start}&end_date=${end}`;
                    });
                } else if (result.dismiss === Swal.DismissReason.cancel) {
                    Swal.fire({
                        icon: 'error',
                        title: 'Téléchargement annulé',
                        text: 'Aucun téléchargement n\'a été effectué.',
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
        });
    }
});


