const valueLabelPlugin = {
    id: 'valueLabelPlugin',
    afterDatasetsDraw(chart) {
        const { ctx } = chart;
        ctx.save();

        chart.data.datasets.forEach((dataset, datasetIndex) => {
            const meta = chart.getDatasetMeta(datasetIndex);

            meta.data.forEach((element, index) => {
                const value = dataset.data[index];
                if (value === null || value === undefined) return;

                ctx.font = 'bold 12px Segoe UI';
                ctx.fillStyle = '#222';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';

                if (chart.config.type === 'bar') {
                    const x = element.x;
                    const y = element.y - 12;
                    ctx.fillText('₹' + Math.round(value).toLocaleString('en-IN'), x, y);
                }

                if (chart.config.type === 'line') {
                    const x = element.x;
                    const y = element.y - 15;
                    ctx.fillText('₹' + Math.round(value).toLocaleString('en-IN'), x, y);
                }

                if (chart.config.type === 'pie') {
                    const total = dataset.data.reduce((a, b) => a + b, 0);
                    const percentage = ((value / total) * 100).toFixed(1) + '%';

                    const angle = (element.startAngle + element.endAngle) / 2;
                    const radius = element.outerRadius * 0.62;
                    const x = element.x + Math.cos(angle) * radius;
                    const y = element.y + Math.sin(angle) * radius;

                    ctx.fillStyle = '#fff';
                    ctx.font = 'bold 11px Segoe UI';
                    ctx.fillText('₹' + Math.round(value).toLocaleString('en-IN'), x, y - 8);
                    ctx.fillText(percentage, x, y + 8);
                }
            });
        });

        ctx.restore();
    }
};

Chart.register(valueLabelPlugin);

class CloudCostCalculator {
    constructor() {
        this.currentProvider = 'aws';
        this.currentTimePeriod = 1;
        this.chart = null;
        this.pieChart = null;
        this.lineChart = null;
        this.exchangeRate = 83;
        this.init();
    }

    init() {
        this.bindEvents();
        this.updateDisplay();
    }

    bindEvents() {
        document.querySelectorAll('.provider-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.provider-btn').forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');
                this.currentProvider = e.currentTarget.dataset.provider;
                this.updateDisplay();
            });
        });

        document.querySelectorAll('.time-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');
                this.currentTimePeriod = parseInt(e.currentTarget.dataset.time);
                this.updateDisplay();
            });
        });

        document.querySelectorAll('input').forEach(input => {
            input.addEventListener('input', () => this.updateDisplay());
        });
    }

    getPricing(provider) {
        const prices = {
            aws: { compute: 8.30, storage: 1.91, transfer: 7.47 },
            azure: { compute: 9.96, storage: 1.74, transfer: 7.22 },
            gcp: { compute: 7.89, storage: 1.66, transfer: 9.96 }
        };
        return prices[provider] || prices.aws;
    }

    formatINR(amount) {
        return '₹' + Math.round(amount).toLocaleString('en-IN');
    }

    formatUSD(amount) {
        return '$' + (amount / this.exchangeRate).toFixed(2);
    }

    getCurrentValues() {
        const instances = parseFloat(document.getElementById('computeInstances').value) || 0;
        const storageGB = parseFloat(document.getElementById('storageGB').value) || 0;
        const dataTransferGB = parseFloat(document.getElementById('dataTransferGB').value) || 0;
        const computeHours = parseFloat(document.getElementById('computeHours').value) || 0;
        const months = this.currentTimePeriod;
        const pricing = this.getPricing(this.currentProvider);

        const computeCost = instances * pricing.compute * computeHours * months;
        const storageCost = storageGB * pricing.storage * months;
        const transferCost = dataTransferGB * pricing.transfer;
        const totalCost = computeCost + storageCost + transferCost;

        return {
            instances,
            storageGB,
            dataTransferGB,
            computeHours,
            months,
            pricing,
            computeCost,
            storageCost,
            transferCost,
            totalCost
        };
    }

    updateDisplay() {
        const values = this.getCurrentValues();

        document.getElementById('totalCost').innerHTML =
            this.formatINR(values.totalCost) + "<br><small>" + this.formatUSD(values.totalCost) + "</small>";

        document.getElementById('computeCost').innerHTML =
            this.formatINR(values.computeCost) + "<br><small>" + this.formatUSD(values.computeCost) + "</small>";

        document.getElementById('storageCost').innerHTML =
            this.formatINR(values.storageCost) + "<br><small>" + this.formatUSD(values.storageCost) + "</small>";

        document.getElementById('transferCost').innerHTML =
            this.formatINR(values.transferCost) + "<br><small>" + this.formatUSD(values.transferCost) + "</small>";

        document.getElementById('providerLabel').textContent =
            `${this.currentProvider.toUpperCase()} - ${this.currentTimePeriod} Month${this.currentTimePeriod > 1 ? 's' : ''}`;

        this.updateCharts();
    }

    updateCharts() {
        const barCtx = document.getElementById('costChart').getContext('2d');
        const pieCtx = document.getElementById('pieChart').getContext('2d');
        const lineCtx = document.getElementById('lineChart').getContext('2d');

        const instances = parseFloat(document.getElementById('computeInstances').value) || 0;
        const storageGB = parseFloat(document.getElementById('storageGB').value) || 0;
        const dataTransferGB = parseFloat(document.getElementById('dataTransferGB').value) || 0;
        const computeHours = parseFloat(document.getElementById('computeHours').value) || 0;
        const months = this.currentTimePeriod;

        const awsTotal = instances * 8.30 * computeHours * months + storageGB * 1.91 * months + dataTransferGB * 7.47;
        const azureTotal = instances * 9.96 * computeHours * months + storageGB * 1.74 * months + dataTransferGB * 7.22;
        const gcpTotal = instances * 7.89 * computeHours * months + storageGB * 1.66 * months + dataTransferGB * 9.96;

        if (this.chart) this.chart.destroy();

        this.chart = new Chart(barCtx, {
            type: 'bar',
            data: {
                labels: ['AWS', 'GCP', 'Azure'],
                datasets: [{
                    label: `${this.currentTimePeriod} Months`,
                    data: [awsTotal, gcpTotal, azureTotal],
                    backgroundColor: ['#ff9900', '#4285f4', '#0078d4'],
                    borderColor: ['#e68900', '#3367d6', '#106ebe'],
                    borderWidth: 2,
                    borderRadius: 10
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: {
                    padding: {
                        top: 30
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const value = context.raw;
                                return ` ${this.formatINR(value)} / ${this.formatUSD(value)}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: (value) => '₹' + Math.round(value).toLocaleString('en-IN')
                        }
                    }
                }
            }
        });

        if (this.pieChart) this.pieChart.destroy();

        this.pieChart = new Chart(pieCtx, {
            type: 'pie',
            data: {
                labels: ['AWS', 'GCP', 'Azure'],
                datasets: [{
                    data: [awsTotal, gcpTotal, azureTotal],
                    backgroundColor: ['#ff9900', '#4285f4', '#0078d4'],
                    borderColor: ['#ffffff', '#ffffff', '#ffffff'],
                    borderWidth: 2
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
                            label: (context) => {
                                const value = context.raw;
                                return ` ${context.label}: ${this.formatINR(value)} / ${this.formatUSD(value)}`;
                            }
                        }
                    }
                }
            }
        });

        const current = this.getCurrentValues();

        if (this.lineChart) this.lineChart.destroy();

        this.lineChart = new Chart(lineCtx, {
            type: 'line',
            data: {
                labels: ['Compute Cost', 'Storage Cost', 'Transfer Cost'],
                datasets: [{
                    label: `${this.currentProvider.toUpperCase()} Cost`,
                    data: [current.computeCost, current.storageCost, current.transferCost],
                    borderColor: '#28a745',
                    backgroundColor: 'rgba(40, 167, 69, 0.2)',
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: ['#ff6384', '#36a2eb', '#ffce56'],
                    pointBorderColor: '#fff',
                    pointRadius: 6,
                    pointHoverRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: {
                    padding: {
                        top: 30
                    }
                },
                plugins: {
                    legend: {
                        display: true
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const value = context.raw;
                                return ` ${this.formatINR(value)} / ${this.formatUSD(value)}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: (value) => '₹' + Math.round(value).toLocaleString('en-IN')
                        }
                    }
                }
            }
        });
    }
}

new CloudCostCalculator();