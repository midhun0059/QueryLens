/**
 * Automatic Chart.js visualization engine.
 * Infers optimal chart type and axes from SQL results or Gemini AI recommendations.
 */

const CHART_PALETTE = [
  '#3b82f6',
  '#8b5cf6',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#f97316',
  '#84cc16',
];

function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function createChartEngine() {
  const typeSelectEl = document.getElementById('chartTypeSelect');
  const xSelectEl = document.getElementById('chartXSelect');
  const yCheckboxesEl = document.getElementById('chartYCheckboxes');
  const downloadBtn = document.getElementById('downloadChartBtn');
  const emptyStateEl = document.getElementById('chartEmptyState');
  const canvasWrapperEl = document.getElementById('chartCanvasWrapper');
  const canvasEl = document.getElementById('chartCanvas');

  let chartInstance = null;
  let lastResult = null;
  let currentTitle = 'Query Visualization';
  let selectedYAxes = [];

  function getThemeColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      text: isLight ? '#334155' : '#cbd5e1',
      grid: isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.14)',
      tooltipBg: isLight ? '#0f172a' : '#1e293b',
    };
  }

  function inferDefaults(result, aiRecommendation) {
    const columns = result.columns || [];
    const meta = result.columnMeta || columns.map((name) => ({ name, kind: 'string' }));

    const numericCols = meta.filter((c) => c.kind === 'number').map((c) => c.name);
    const nonNumericCols = meta.filter((c) => c.kind !== 'number').map((c) => c.name);

    // Filter out ID-like columns if other numeric metrics exist
    const metricCols = numericCols.filter((c) => !/(^id$|_id$)/i.test(c));
    const preferredNumerics = metricCols.length > 0 ? metricCols : numericCols;

    let xAxis = nonNumericCols[0] || columns[0] || '';
    let yAxes = preferredNumerics.slice(0, 3);
    let chartType = 'bar';
    let title = 'Query Visualization';

    // Heuristic chart type based on X-axis semantics
    const xMeta = meta.find((m) => m.name === xAxis);
    if (xMeta && (xMeta.kind === 'date' || /month|date|year|week|day|time/i.test(xAxis))) {
      chartType = 'line';
    } else if (numericCols.length >= 2 && nonNumericCols.length === 0) {
      chartType = 'scatter';
      xAxis = numericCols[0];
      yAxes = [numericCols[1]];
    }

    // Apply Gemini AI recommendation if columns match the actual SQL result
    if (aiRecommendation && aiRecommendation.shouldChart !== false) {
      if (aiRecommendation.chartType) {
        chartType = aiRecommendation.chartType;
      }
      if (aiRecommendation.xAxis && columns.includes(aiRecommendation.xAxis)) {
        xAxis = aiRecommendation.xAxis;
      }
      if (Array.isArray(aiRecommendation.yAxes)) {
        const validAiY = aiRecommendation.yAxes.filter((y) => numericCols.includes(y));
        if (validAiY.length > 0) {
          yAxes = validAiY;
        }
      }
      if (aiRecommendation.title) {
        title = aiRecommendation.title;
      }
    }

    return { chartType, xAxis, yAxes, numericCols, columns, title };
  }

  function populateControls(result, defaults) {
    // X-Axis select
    xSelectEl.innerHTML = '';
    for (const col of defaults.columns) {
      const opt = document.createElement('option');
      opt.value = col;
      opt.textContent = col;
      xSelectEl.appendChild(opt);
    }
    xSelectEl.value = defaults.xAxis;
    typeSelectEl.value = defaults.chartType;

    // Y-Axis numeric checkboxes
    yCheckboxesEl.innerHTML = '';
    selectedYAxes = [...defaults.yAxes];

    if (defaults.numericCols.length === 0) {
      yCheckboxesEl.innerHTML = '<span class="muted-text">No numeric columns detected</span>';
      return;
    }

    for (const numCol of defaults.numericCols) {
      const label = document.createElement('label');
      label.className = 'y-chip';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = numCol;
      cb.checked = selectedYAxes.includes(numCol);

      cb.addEventListener('change', () => {
        if (cb.checked) {
          if (!selectedYAxes.includes(numCol)) selectedYAxes.push(numCol);
        } else {
          selectedYAxes = selectedYAxes.filter((c) => c !== numCol);
        }
        drawChart();
      });

      const span = document.createElement('span');
      span.textContent = numCol;

      label.append(cb, span);
      yCheckboxesEl.appendChild(label);
    }
  }

  function destroyChart() {
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }
  }

  function drawChart() {
    if (!lastResult || !lastResult.rows || lastResult.rows.length === 0 || selectedYAxes.length === 0) {
      destroyChart();
      canvasWrapperEl.classList.add('hidden');
      emptyStateEl.classList.remove('hidden');
      return false;
    }

    if (typeof window.Chart !== 'function') {
      emptyStateEl.classList.remove('hidden');
      canvasWrapperEl.classList.add('hidden');
      return false;
    }

    emptyStateEl.classList.add('hidden');
    canvasWrapperEl.classList.remove('hidden');
    destroyChart();

    const chartType = typeSelectEl.value;
    const xCol = xSelectEl.value;
    const rows = lastResult.rows.slice(0, 60);
    const theme = getThemeColors();

    const isCircular = chartType === 'pie' || chartType === 'doughnut';
    const isScatter = chartType === 'scatter';

    let chartData;
    if (isScatter) {
      const yCol = selectedYAxes[0];
      chartData = {
        datasets: [
          {
            label: `${yCol} vs ${xCol}`,
            data: rows.map((r) => ({
              x: Number(r[xCol]) || 0,
              y: Number(r[yCol]) || 0,
            })),
            backgroundColor: hexToRgba(CHART_PALETTE[0], 0.75),
            borderColor: CHART_PALETTE[0],
            pointRadius: 5,
          },
        ],
      };
    } else if (isCircular) {
      const yCol = selectedYAxes[0];
      const labels = rows.map((r) => String(r[xCol] ?? 'N/A'));
      const values = rows.map((r) => Number(r[yCol]) || 0);
      const bgColors = labels.map((_, idx) => hexToRgba(CHART_PALETTE[idx % CHART_PALETTE.length], 0.82));
      const borderColors = labels.map((_, idx) => CHART_PALETTE[idx % CHART_PALETTE.length]);

      chartData = {
        labels,
        datasets: [
          {
            label: yCol,
            data: values,
            backgroundColor: bgColors,
            borderColor: borderColors,
            borderWidth: 1.5,
          },
        ],
      };
    } else {
      const labels = rows.map((r) => String(r[xCol] ?? 'N/A'));
      chartData = {
        labels,
        datasets: selectedYAxes.map((yCol, idx) => {
          const color = CHART_PALETTE[idx % CHART_PALETTE.length];
          return {
            label: yCol,
            data: rows.map((r) => (r[yCol] === null || r[yCol] === undefined ? null : Number(r[yCol]))),
            backgroundColor: chartType === 'line' ? hexToRgba(color, 0.18) : hexToRgba(color, 0.78),
            borderColor: color,
            borderWidth: 2,
            borderRadius: chartType === 'bar' ? 5 : 0,
            tension: chartType === 'line' ? 0.3 : 0,
            fill: chartType === 'line' && selectedYAxes.length === 1,
            pointRadius: chartType === 'line' ? 4 : 0,
          };
        }),
      };
    }

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: theme.text, boxWidth: 12 },
        },
        title: {
          display: Boolean(currentTitle),
          text: currentTitle,
          color: theme.text,
          font: { size: 14, weight: '600' },
          padding: { bottom: 12 },
        },
        tooltip: {
          backgroundColor: theme.tooltipBg,
          padding: 10,
          cornerRadius: 8,
        },
      },
      scales: isCircular
        ? {}
        : {
            x: {
              ticks: { color: theme.text, maxRotation: 40 },
              grid: { color: theme.grid },
            },
            y: {
              beginAtZero: true,
              ticks: { color: theme.text },
              grid: { color: theme.grid },
            },
          },
    };

    chartInstance = new window.Chart(canvasEl.getContext('2d'), {
      type: chartType,
      data: chartData,
      options,
    });

    return true;
  }

  function update(result, aiRecommendation = null) {
    lastResult = result;
    if (!result || !result.rows || result.rows.length === 0) {
      selectedYAxes = [];
      drawChart();
      return false;
    }

    const defaults = inferDefaults(result, aiRecommendation);
    currentTitle = defaults.title;
    populateControls(result, defaults);
    return drawChart();
  }

  function refreshTheme() {
    if (lastResult && selectedYAxes.length > 0) {
      drawChart();
    }
  }

  typeSelectEl.addEventListener('change', drawChart);
  xSelectEl.addEventListener('change', drawChart);

  downloadBtn.addEventListener('click', () => {
    if (!chartInstance) return;
    const link = document.createElement('a');
    link.href = canvasEl.toDataURL('image/png', 1.0);
    link.download = `query-chart-${Date.now()}.png`;
    link.click();
  });

  return {
    update,
    refreshTheme,
    hasChart: () => Boolean(chartInstance),
  };
}
