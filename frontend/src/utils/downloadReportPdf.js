function parseCssColor(color) {
  const match = String(color).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  if (!match) return [253, 250, 246]
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

function waitForPaint() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  })
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForCompetitorChart() {
  const section = document.getElementById('report-pdf-competitors')
  if (!section) return
  for (let i = 0; i < 20; i += 1) {
    if (section.querySelector('.recharts-bar-rectangle, .recharts-rectangle')) return
    await wait(50)
  }
}

function hideForCapture(selectors) {
  const restored = []
  selectors.forEach((selector) => {
    document.querySelectorAll(selector).forEach((el) => {
      restored.push([el, el.style.display])
      el.style.display = 'none'
    })
  })
  return restored
}

function restoreHidden(restored) {
  restored.forEach(([el, display]) => {
    el.style.display = display
  })
}

function prepareClone(clonedDoc) {
  const dark = document.documentElement.classList.contains('dark')
  const root = clonedDoc.getElementById('report-page-content')
  if (!root) return

  clonedDoc.documentElement.classList.toggle('dark', dark)
  root.querySelectorAll('*').forEach((el) => {
    el.style.transform = 'none'
    el.style.opacity = '1'
    el.style.animation = 'none'
    el.style.transition = 'none'
  })

  root.querySelectorAll('h1, h2, h3').forEach((el) => {
    if (el.closest('[data-strategy-dashboard]')) return
    el.style.color = dark ? '#ffffff' : '#111827'
    el.style.fontFamily = 'Georgia, "Times New Roman", serif'
    el.style.opacity = '1'
  })
}

function collectKeepRanges(source, scale) {
  const sourceTop = source.getBoundingClientRect().top + window.scrollY
  return Array.from(source.querySelectorAll('.pdf-keep, .card'))
    .map((el) => {
      const rect = el.getBoundingClientRect()
      const top = (rect.top + window.scrollY - sourceTop) * scale
      const bottom = top + rect.height * scale
      return { top, bottom, height: bottom - top }
    })
    .filter((range) => range.height > 8)
    .sort((a, b) => a.top - b.top)
}

function nextSliceEnd(start, pageHeightPx, canvasHeight, ranges) {
  let end = Math.min(start + pageHeightPx, canvasHeight)
  if (end >= canvasHeight) return canvasHeight

  for (const range of ranges) {
    const cutsRange = range.top > start + 2 && range.top < end && range.bottom > end
    const fitsOnPage = range.height <= pageHeightPx - 8
    if (cutsRange && fitsOnPage) {
      end = Math.max(start + 1, Math.floor(range.top))
      break
    }
  }

  return end
}

function addCanvasSlice(pdf, canvas, start, end, pageWidth, margin, background) {
  const sliceHeight = Math.max(1, Math.round(end - start))
  const slice = document.createElement('canvas')
  slice.width = canvas.width
  slice.height = sliceHeight
  const ctx = slice.getContext('2d')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, slice.width, slice.height)
  ctx.drawImage(canvas, 0, start, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight)

  const imgWidth = pageWidth - margin * 2
  const imgHeight = (sliceHeight * imgWidth) / canvas.width
  pdf.addImage(slice.toDataURL('image/jpeg', 0.95), 'JPEG', margin, margin, imgWidth, imgHeight)
}

export async function downloadReportPdf(report) {
  const source = document.getElementById('report-page-content')
  const title = document.getElementById('report-pdf-title')
  const competitors = document.getElementById('report-pdf-competitors')
  if (!source) {
    throw new Error('Report page content was not found.')
  }

  const html2canvas = (await import('html2canvas')).default
  const { jsPDF } = await import('jspdf')
  const previousScroll = window.scrollY
  const background = getComputedStyle(document.body).backgroundColor || '#fdfaf6'
  const hidden = hideForCapture([
    '#report-sticky-header',
    'button[aria-label="Toggle dark mode"]',
    'button[aria-label="Open AI Assistant"]',
  ])

  if (title) title.classList.remove('hidden')
  if (competitors) competitors.classList.remove('pdf-only')
  window.scrollTo(0, 0)
  await waitForPaint()
  await waitForCompetitorChart()

  try {
    const scale = 2
    const canvas = await html2canvas(source, {
      scale,
      useCORS: true,
      backgroundColor: background,
      scrollX: 0,
      scrollY: 0,
      windowWidth: document.documentElement.clientWidth,
      logging: false,
      onclone: prepareClone,
    })

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    const margin = 8
    const imgWidth = pageWidth - margin * 2
    const pageHeightPx = ((pageHeight - margin * 2) * canvas.width) / imgWidth
    const ranges = collectKeepRanges(source, scale)

    let start = 0
    let page = 0
    while (start < canvas.height - 1) {
      const end = nextSliceEnd(start, pageHeightPx, canvas.height, ranges)
      if (page > 0) pdf.addPage()
      const [r, g, b] = parseCssColor(background)
      pdf.setFillColor(r, g, b)
      pdf.rect(0, 0, pageWidth, pageHeight, 'F')
      addCanvasSlice(pdf, canvas, start, end, pageWidth, margin, background)
      start = end
      page += 1
    }

    pdf.save(`market-report-${report.business_type || 'report'}-${Date.now()}.pdf`)
  } finally {
    if (title) title.classList.add('hidden')
    if (competitors) competitors.classList.add('pdf-only')
    restoreHidden(hidden)
    window.scrollTo(0, previousScroll)
  }
}
