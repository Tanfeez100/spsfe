import React, { useState, useMemo, useEffect } from 'react'
import StudentIdCard from './StudentIdCard'
import { CLASS_OPTIONS, normalizeSchoolClass } from '../../constants/schoolOptions'
import { emitToast } from '../../Api/auth'
import { saveBlobWithPicker } from '../../utils/fileDownload'
import { getAllStudents } from '../../Api/students'
import html2canvas from 'html2canvas-pro'
import { jsPDF } from 'jspdf'
import { useDocumentTemplates } from '../../context/DocumentTemplateContext'
import { DOCUMENT_TEMPLATES } from '../../constants/documentTemplateRegistry'
import StaffBatchIdCardGenerator from '../Teacher/StaffBatchIdCardGenerator'
import ThemedSelect from '../ThemedSelect'

// Safe constructor helper for jsPDF across Vite / ESM environments
const createJsPdf = (options) => {
  const Constructor = typeof jsPDF === 'function'
    ? jsPDF
    : (jsPDF?.jsPDF || (typeof window !== 'undefined' && window.jspdf?.jsPDF))
  if (!Constructor) {
    throw new Error('PDF library (jsPDF) is not initialized')
  }
  return new Constructor(options)
}

const EMPTY_LIST = []

function BatchIdCardGenerator({
  isOpen = true,
  onClose = null,
  students = EMPTY_LIST,
  teachers = EMPTY_LIST,
  initialClass = '',
  isPage = false,
}) {
  if (!isOpen && !isPage) return null

  // Self-fetch real students if parent didn't provide any or while loading
  const [autoStudents, setAutoStudents] = useState([])
  const [loadingRealStudents, setLoadingRealStudents] = useState(false)
  const hasProvidedStudents = Array.isArray(students) && students.length > 0

  useEffect(() => {
    if (hasProvidedStudents) return
    let isMounted = true
    setLoadingRealStudents(true)
    getAllStudents()
      .then((res) => {
        const list = Array.isArray(res?.students)
          ? res.students
          : Array.isArray(res)
          ? res
          : []
        if (isMounted && list.length > 0) {
          setAutoStudents(list)
        }
      })
      .catch((err) => {
        console.warn('BatchIdCardGenerator: Could not auto-fetch real students:', err)
      })
      .finally(() => {
        if (isMounted) setLoadingRealStudents(false)
      })
    return () => {
      isMounted = false
    }
  }, [hasProvidedStudents])

  // Effective students (always prefer real passed students, then auto-fetched real students)
  const effectiveStudents = useMemo(() => {
    if (students && students.length > 0) return students
    if (autoStudents && autoStudents.length > 0) return autoStudents
    return []
  }, [students, autoStudents])

  const [selectedClass, setSelectedClass] = useState(initialClass || '1')
  const [selectedSection, setSelectedSection] = useState('all')
  const [validTillYear, setValidTillYear] = useState('2027')
  const [cardType, setCardType] = useState('id_card') // 'id_card' | 'admit_card'
  const [activeTab, setActiveTab] = useState('id_card') // 'id_card' | 'admit_card' | 'staff' | 'templates'
  const [orientation, setOrientation] = useState('vertical') // Default: Vertical (55mm x 85mm)
  const [printScope, setPrintScope] = useState('batch') // 'batch' | 'single'

  useEffect(() => {
    const handleAfterPrint = () => setPrintScope('batch')
    window.addEventListener('afterprint', handleAfterPrint)
    return () => window.removeEventListener('afterprint', handleAfterPrint)
  }, [])
  const [cardsPerPage, setCardsPerPage] = useState(9) // Standard: 9 cards per A4 page (3x3 grid)
  const [searchTerm, setSearchTerm] = useState('')
  const [hasGenerated, setHasGenerated] = useState(true)
  const [zoomLevel, setZoomLevel] = useState(100) // Screen preview zoom percentage: 100% | 125% | 150%
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [downloadingPng, setDownloadingPng] = useState(false)
  const [isClassDropdownOpen, setIsClassDropdownOpen] = useState(false)
  const [inspectingStudent, setInspectingStudent] = useState(null)

  // Document Template Integration
  const docContext = useDocumentTemplates()
  const activeSystemTemplate = docContext?.getActiveTemplateId
    ? docContext.getActiveTemplateId(cardType)
    : (cardType === 'admit_card' ? 'admit_card_modern_blue' : 'id_card_modern_blue')
  const [selectedTemplate, setSelectedTemplate] = useState(activeSystemTemplate)

  useEffect(() => {
    setSelectedTemplate(activeSystemTemplate)
  }, [activeSystemTemplate, cardType])

  const availableTemplates = DOCUMENT_TEMPLATES[cardType] || []

  // Dynamic student counts for class selector badges from real data
  const classCounts = useMemo(() => {
    const counts = {}
    const list = effectiveStudents
    list.forEach((s) => {
      const sClass = (s.Class || s.class || '').toString().trim()
      const norm = normalizeSchoolClass(sClass) || sClass
      if (norm) {
        counts[norm] = (counts[norm] || 0) + 1
      }
    })
    return counts
  }, [effectiveStudents])

  // Automatically switch to first class with real students if initial class has 0 students
  useEffect(() => {
    if (effectiveStudents.length === 0) return
    const normSelected = normalizeSchoolClass(selectedClass) || selectedClass
    if ((!classCounts[normSelected] || classCounts[normSelected] === 0) && selectedClass !== 'all') {
      const availableClasses = Object.keys(classCounts).filter((k) => classCounts[k] > 0)
      if (availableClasses.length > 0) {
        setSelectedClass(availableClasses[0])
      }
    }
  }, [effectiveStudents, classCounts, selectedClass])

  // Close class dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest('#class-dropdown-container')) {
        setIsClassDropdownOpen(false)
      }
    }
    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [])

  // When initialClass changes or modal opens
  useEffect(() => {
    if (initialClass) {
      setSelectedClass(initialClass)
    }
  }, [initialClass, isOpen])

  // Filter students by selected class and section (Strictly Real Data)
  const matchingStudents = useMemo(() => {
    const listToFilter = effectiveStudents
    return listToFilter.filter((s) => {
      const sClass = (s.Class || s.class || '').toString().trim()
      const normSClass = normalizeSchoolClass(sClass) || sClass
      const normSelected = normalizeSchoolClass(selectedClass) || selectedClass

      const matchClass =
        selectedClass === 'all' ||
        normSClass.toLowerCase() === normSelected.toLowerCase() ||
        sClass.toLowerCase() === selectedClass.toLowerCase()

      const sSec = (s.Section || s.section || 'A').toString().trim().toUpperCase()
      const matchSection =
        selectedSection === 'all' || sSec === selectedSection.toUpperCase()

      const sName = (s.Name || s.name || '').toLowerCase()
      const sRoll = (s.Roll || s.roll_no || '').toString()
      const matchSearch =
        !searchTerm ||
        sName.includes(searchTerm.toLowerCase()) ||
        sRoll.includes(searchTerm)

      return matchClass && matchSection && matchSearch
    })
  }, [effectiveStudents, selectedClass, selectedSection, searchTerm])

  // Split students into chunks of 9 (or 6) per A4 page
  const a4Pages = useMemo(() => {
    const pages = []
    const chunkSize = Number(cardsPerPage) || 9
    for (let i = 0; i < matchingStudents.length; i += chunkSize) {
      pages.push(matchingStudents.slice(i, i + chunkSize))
    }
    return pages
  }, [matchingStudents, cardsPerPage])

  const handleStartGeneration = () => {
    setHasGenerated(true)
    emitToast(
      'success',
      `Ready! ${matchingStudents.length} ${cardType === 'admit_card' ? 'Admit' : 'ID'} Cards for Class ${selectedClass} (${a4Pages.length} A4 Sheet${a4Pages.length > 1 ? 's' : ''})!`,
      'Cards Ready'
    )
  }

  // Print: Triggers native browser print dialog with exact A4 sheet sizing
  const handlePrintAll = () => {
    setPrintScope('batch')
    setHasGenerated(true)
    window.focus()
    setTimeout(() => {
      window.print()
    }, 100)
  }

  // Direct High-Resolution Multi-page A4 PDF Download
  const handleDownloadPDF = async () => {
    setDownloadingPdf(true)
    const isStaffTab = activeTab === 'staff'
    const zoomSelector = isStaffTab ? '.staff-sheet-zoom-container' : '.sps-sheet-zoom-container'
    const sheetSelector = isStaffTab ? '.staff-a4-sheet' : '.sps-a4-sheet'

    // Temporarily reset any on-screen zoom so html2canvas renders exact untransformed 100% sheet
    const savedTransforms = Array.from(document.querySelectorAll(zoomSelector)).map((el) => {
      const prev = el.style.transform
      el.style.transform = 'none'
      return { el, prev }
    })

    try {
      const sheetElements = document.querySelectorAll(sheetSelector)
      if (!sheetElements || sheetElements.length === 0) {
        emitToast('error', 'No sheet found in DOM to render PDF (switch to A4 Sheets view)', 'Error')
        return
      }

      const pdf = createJsPdf({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      })

      for (let i = 0; i < sheetElements.length; i++) {
        const sheetEl = sheetElements[i]
        const canvas = await html2canvas(sheetEl, {
          scale: 2.0,
          useCORS: true,
          allowTaint: true,
          logging: false,
          scrollX: 0,
          scrollY: 0,
          backgroundColor: '#ffffff',
          ignoreElements: (el) => el.classList && el.classList.contains('sps-print-no-show'),
        })

        const imgData = canvas.toDataURL('image/jpeg', 0.95)
        if (i > 0) pdf.addPage('a4', 'portrait')
        pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST')
      }

      const filename = isStaffTab
        ? `Star_Public_School_Staff_ID_Cards_${Date.now()}.pdf`
        : `Star_Public_School_${cardType === 'admit_card' ? 'Admit_Cards' : 'ID_Cards'}_Class_${selectedClass}_${Date.now()}.pdf`
      const pdfBlob = pdf.output('blob')
      const saveResult = await saveBlobWithPicker(pdfBlob, filename, 'PDF Document', 'application/pdf', ['.pdf'])
      if (saveResult === 'saved') {
        emitToast('success', `Saved ${filename} successfully!`, 'PDF Downloaded')
      }
    } catch (err) {
      console.error('Failed to generate PDF:', err)
      emitToast('error', `PDF download failed: ${err?.message || 'Error creating PDF'}`, 'Error')
    } finally {
      // Restore on-screen zoom
      savedTransforms.forEach(({ el, prev }) => {
        el.style.transform = prev
      })
      setDownloadingPdf(false)
    }
  }

  // Direct High-Resolution PNG Sheet Download (Captures first sheet)
  const handleDownloadPNG = async () => {
    setDownloadingPng(true)
    const isStaffTab = activeTab === 'staff'
    const zoomSelector = isStaffTab ? '.staff-sheet-zoom-container' : '.sps-sheet-zoom-container'
    const sheetSelector = isStaffTab ? '.staff-a4-sheet' : '.sps-a4-sheet'

    // Temporarily reset any on-screen zoom
    const savedTransforms = Array.from(document.querySelectorAll(zoomSelector)).map((el) => {
      const prev = el.style.transform
      el.style.transform = 'none'
      return { el, prev }
    })

    try {
      const firstSheet = document.querySelector(sheetSelector)
      if (!firstSheet) {
        emitToast('error', 'No sheet found to capture image (switch to A4 Sheets view)', 'Error')
        return
      }

      const canvas = await html2canvas(firstSheet, {
        scale: 2.2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        scrollX: 0,
        scrollY: 0,
        backgroundColor: '#ffffff',
        ignoreElements: (el) => el.classList && el.classList.contains('sps-print-no-show'),
      })

      const filename = isStaffTab
        ? `Star_Public_School_Staff_ID_Sheet_1_${Date.now()}.png`
        : `Star_Public_School_${cardType === 'admit_card' ? 'Admit_Cards' : 'ID_Cards'}_Class_${selectedClass}_Sheet_1.png`
      const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (!pngBlob) throw new Error('Could not generate PNG image')

      const saveResult = await saveBlobWithPicker(pngBlob, filename, 'PNG Image', 'image/png', ['.png'])
      if (saveResult === 'saved') {
        emitToast('success', `Saved ${filename} successfully!`, 'PNG Downloaded')
      }
    } catch (err) {
      console.error('Failed to capture PNG:', err)
      emitToast('error', `PNG download failed: ${err?.message || 'Error capturing image'}`, 'Error')
    } finally {
      // Restore on-screen zoom
      savedTransforms.forEach(({ el, prev }) => {
        el.style.transform = prev
      })
      setDownloadingPng(false)
    }
  }

  // Quick Single Student Card PNG Download (High-Definition Unscaled Capture)
  const handleDownloadSingleCardPNG = async (student, elementId) => {
    try {
      const cardEl = document.getElementById(elementId)
      if (!cardEl) return
      const sName = student.Name || student.name || 'Student'
      const naturalW = cardEl.offsetWidth || (cardType === 'admit_card' ? 800 : 350)
      const naturalH = cardEl.offsetHeight || (cardType === 'admit_card' ? 1100 : 541)
      const exportScale = naturalW > 500 ? 2 : 3

      // Create an unscaled offscreen host to ensure exact native capture without parent scale interference
      const offscreenHost = document.createElement('div')
      offscreenHost.style.position = 'fixed'
      offscreenHost.style.top = '0'
      offscreenHost.style.left = '-10000px'
      offscreenHost.style.width = `${naturalW}px`
      offscreenHost.style.height = `${naturalH}px`
      offscreenHost.style.transform = 'none'
      offscreenHost.style.zIndex = '-9999'
      offscreenHost.style.overflow = 'visible'
      offscreenHost.style.background = 'transparent'

      // Clone card element directly into offscreen host
      const clone = cardEl.cloneNode(true)
      clone.style.transform = 'none'
      clone.style.margin = '0'
      clone.style.position = 'static'
      clone.style.width = `${naturalW}px`
      clone.style.height = `${naturalH}px`
      clone.style.boxShadow = 'none'

      // Synchronize image sources from original card to clone
      const origImgs = cardEl.querySelectorAll('img')
      const cloneImgs = clone.querySelectorAll('img')
      origImgs.forEach((orig, idx) => {
        if (cloneImgs[idx]) {
          cloneImgs[idx].src = orig.src
        }
      })

      offscreenHost.appendChild(clone)
      document.body.appendChild(offscreenHost)

      try {
        const canvas = await html2canvas(clone, {
          scale: exportScale,
          useCORS: true,
          allowTaint: true,
          logging: false,
          backgroundColor: null,
          width: naturalW,
          height: naturalH,
        })

        const filename = `ID_Card_${sName.replace(/\s+/g, '_')}_Roll_${student.Roll || student.roll || student.roll_no || '0'}.png`
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
        if (!blob) throw new Error('Could not generate PNG image')

        const saveResult = await saveBlobWithPicker(blob, filename, 'PNG Image', 'image/png', ['.png'])
        if (saveResult === 'saved') {
          emitToast('success', `Saved ID card for ${sName}!`, 'Card Downloaded')
        }
      } finally {
        if (document.body.contains(offscreenHost)) {
          document.body.removeChild(offscreenHost)
        }
      }
    } catch (err) {
      console.error('Failed to download card:', err)
      emitToast('error', `Download failed: ${err?.message}`, 'Error')
    }
  }

  const containerClass = isPage
    ? `sps-id-studio-root sps-print-scope-${printScope} w-full flex flex-col space-y-4`
    : `sps-id-modal-backdrop sps-print-scope-${printScope} fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto`

  const shellClass = isPage
    ? 'w-full flex flex-col space-y-4'
    : 'sps-id-modal-shell relative z-[9999] my-auto flex max-h-[94vh] w-full max-w-6xl flex-col overflow-y-auto rounded-2xl bg-[#f8fafc] shadow-2xl border border-slate-200 p-4 sm:p-6 space-y-4'

  return (
    <div className={containerClass}>
      {/* ================= WYSIWYG EXACT A4 PHYSICAL PRINT & SCREEN STYLES ================= */}
      <style>{`
        /* KPI Lite Gradient Cards (White-dominant UI theme) */
        .kpi-card-blue {
          background: linear-gradient(135deg, #ffffff 55%, rgba(239, 246, 255, 0.9) 100%);
        }
        .kpi-card-emerald {
          background: linear-gradient(135deg, #ffffff 55%, rgba(236, 253, 245, 0.9) 100%);
        }
        .kpi-card-amber {
          background: linear-gradient(135deg, #ffffff 55%, rgba(254, 243, 199, 0.7) 100%);
        }
        .kpi-card-purple {
          background: linear-gradient(135deg, #ffffff 55%, rgba(243, 232, 255, 0.75) 100%);
        }

        /* --- SCREEN RULES --- */
        .sps-a4-sheet {
          width: 210mm;
          min-height: 297mm;
          height: 297mm;
          padding: 16mm 17.5mm;
          box-sizing: border-box;
          background: #ffffff;
          margin: 0 auto;
          box-shadow: 0 12px 30px -6px rgba(15, 23, 42, 0.16), 0 4px 12px -2px rgba(15, 23, 42, 0.08);
          border: 1px solid #cbd5e1;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
        }

        .sps-a4-grid-9 {
          display: grid;
          grid-template-columns: repeat(3, 55mm);
          grid-template-rows: repeat(3, 85mm);
          column-gap: 5mm;
          row-gap: 4mm;
          justify-content: center;
          align-content: center;
          width: 175mm;
          height: 263mm;
          margin: 0 auto;
        }

        .sps-a4-grid-6 {
          display: grid;
          grid-template-columns: repeat(2, 85mm);
          grid-template-rows: repeat(3, 85mm);
          column-gap: 8mm;
          row-gap: 5mm;
          justify-content: center;
          align-content: center;
          width: 178mm;
          height: 265mm;
          margin: 0 auto;
        }

        /* Exact 55mm x 85mm Card Cell with Dotted Scissor Guide Lines */
        .sps-id-card-cell {
          width: 55mm;
          height: 85mm;
          max-width: 55mm;
          max-height: 85mm;
          overflow: hidden;
          box-sizing: border-box;
          border: 0.5px dashed #94a3b8;
          border-radius: 4px;
          background: #ffffff;
          position: relative;
        }

        /* Vector Scaling: 350px x 541px scaled by 0.593926 fits exact 55mm x 85mm */
        .sps-card-scaler {
          width: 350px;
          height: 541px;
          transform: scale(0.593926);
          transform-origin: top left;
        }

          /* Sleek thin scrollbar for modal & sheet canvas */
          .sps-clean-scroll {
            scrollbar-width: thin;
            scrollbar-color: rgba(148, 163, 184, 0.55) transparent;
          }
          .sps-clean-scroll::-webkit-scrollbar {
            width: 6px;
            height: 6px;
          }
          .sps-clean-scroll::-webkit-scrollbar-track {
            background: transparent;
            margin: 8px 0;
          }
          .sps-clean-scroll::-webkit-scrollbar-thumb {
            background-color: rgba(148, 163, 184, 0.55);
            border-radius: 9999px;
          }
          .sps-clean-scroll::-webkit-scrollbar-thumb:hover {
            background-color: rgba(100, 116, 139, 0.8);
          }

        /* --- PRINT RULES: WYSIWYG 1-TO-1 MATCH --- */
        @media print {
          @page {
            size: A4 portrait;
            margin: 0;
          }

          *, *::before, *::after {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          html, body {
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
          }

          nav, header, aside, footer, .sps-print-no-show, body > *:not(#root) {
            display: none !important;
            visibility: hidden !important;
            height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          #root,
          .sps-layout-shell,
          .sps-layout-body,
          .sps-page-shell,
          .sps-page-scroll,
          .sps-id-studio-root,
          .sps-id-modal-backdrop,
          .sps-id-modal-shell {
            position: static !important;
            inset: auto !important;
            max-height: none !important;
            max-width: none !important;
            min-height: 0 !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            box-shadow: none !important;
            border: none !important;
            background: #ffffff !important;
            padding: 0 !important;
            margin: 0 !important;
            display: block !important;
          }

          /* Batch A4 Print Mode (overrides any global body * { visibility: hidden !important; }) */
          .sps-print-scope-batch #sps-printable-id-cards-area,
          .sps-print-scope-batch #sps-printable-id-cards-area * {
            visibility: visible !important;
          }

          .sps-print-scope-batch .sps-inspect-modal-backdrop {
            display: none !important;
          }

          /* Single Card Print Mode (from Inspect Modal) */
          .sps-print-scope-single #sps-printable-id-cards-area {
            display: none !important;
          }

          .sps-print-scope-single .sps-inspect-modal-backdrop,
          .sps-print-scope-single #inspector-card-target,
          .sps-print-scope-single #inspector-card-target * {
            visibility: visible !important;
          }

          .sps-print-scope-single .sps-inspect-modal-backdrop {
            position: static !important;
            display: flex !important;
            justify-content: center !important;
            align-items: center !important;
            width: 100% !important;
            min-height: 295mm !important;
            padding: 0 !important;
            margin: 0 auto !important;
            background: #ffffff !important;
          }

          .sps-print-scope-single .sps-inspect-modal-shell {
            border: none !important;
            box-shadow: none !important;
            background: transparent !important;
            padding: 0 !important;
            margin: 0 auto !important;
            width: auto !important;
            max-width: none !important;
          }

          .sps-print-scope-single .sps-inspect-modal-stage {
            border: none !important;
            background: transparent !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 auto !important;
            overflow: visible !important;
            max-height: none !important;
          }

          .sps-print-scope-single .sps-inspect-modal-stage > div,
          .sps-print-scope-single #inspector-card-target {
            width: auto !important;
            height: auto !important;
            transform: none !important;
            margin: 0 auto !important;
            box-shadow: none !important;
          }

          #sps-printable-id-cards-area {
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            position: static !important;
            width: 100% !important;
            min-height: 0 !important;
            height: auto !important;
            margin: 0 auto !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            overflow: visible !important;
            background: #ffffff !important;
          }

          .sps-sheet-screen-wrapper {
            width: 100% !important;
            min-width: 0 !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            transform: none !important;
            margin: 0 auto !important;
            padding: 0 !important;
          }

          .sps-sheet-zoom-box,
          .sps-sheet-zoom-container {
            width: 210mm !important;
            height: 295mm !important;
            transform: none !important;
            margin: 0 auto !important;
            padding: 0 !important;
            overflow: hidden !important;
          }

          .sps-a4-sheet {
            width: 210mm !important;
            height: 295mm !important;
            max-height: 295mm !important;
            min-height: 0 !important;
            padding: 14mm 17.5mm !important;
            margin: 0 auto !important;
            box-shadow: none !important;
            border: none !important;
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            box-sizing: border-box !important;
            overflow: hidden !important;
            background: #ffffff !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: center !important;
            align-items: center !important;
          }

          .sps-sheet-screen-wrapper:last-child .sps-a4-sheet {
            page-break-after: auto !important;
            break-after: auto !important;
          }

          .sps-a4-grid-9 {
            display: grid !important;
            grid-template-columns: repeat(3, 55mm) !important;
            grid-template-rows: repeat(3, 85mm) !important;
            column-gap: 5mm !important;
            row-gap: 4mm !important;
            justify-content: center !important;
            align-content: center !important;
            justify-items: center !important;
            align-items: center !important;
            width: 175mm !important;
            height: 263mm !important;
            margin: 0 auto !important;
          }

          .sps-a4-grid-6 {
            display: grid !important;
            grid-template-columns: repeat(2, 85mm) !important;
            grid-template-rows: repeat(3, 85mm) !important;
            column-gap: 8mm !important;
            row-gap: 5mm !important;
            justify-content: center !important;
            align-content: center !important;
            justify-items: center !important;
            align-items: center !important;
            width: 178mm !important;
            height: 265mm !important;
            margin: 0 auto !important;
          }

          .sps-id-card-cell {
            width: 55mm !important;
            height: 85mm !important;
            max-width: 55mm !important;
            max-height: 85mm !important;
            overflow: hidden !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            border: 0.5px dashed #94a3b8 !important;
            border-radius: 4px !important;
            background: #ffffff !important;
          }

          .sps-card-scaler {
            width: 350px !important;
            height: 541px !important;
            transform: scale(0.593926) !important;
            transform-origin: top left !important;
          }
        }
      `}</style>

      {/* Main Dialog Shell */}
      <div className={shellClass}>
        {/* ================= 1. TITLE & ACTIONS ================= */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between sps-print-no-show">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold text-[#0f1e36] tracking-tight">
                {activeTab === 'admit_card'
                  ? 'Student Admit Card Studio'
                  : activeTab === 'staff'
                  ? 'Faculty & Staff ID Cards'
                  : activeTab === 'templates'
                  ? 'Document Template Gallery'
                  : 'Student ID Card Studio'}
              </h1>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrintAll}
              className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs sm:text-sm font-bold text-slate-800 shadow-xs hover:bg-slate-50 hover:border-slate-300 transition-all duration-200 cursor-pointer active:scale-98"
            >
              <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              <span>Print All Cards</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPDF}
              disabled={downloadingPdf}
              className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs sm:text-sm font-bold text-slate-800 shadow-xs hover:bg-slate-50 hover:border-slate-300 transition-all duration-200 cursor-pointer active:scale-98 disabled:opacity-50"
            >
              <svg className="w-4 h-4 text-rose-500" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9.5 8.5h-1v2H7v-5h2.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5zm5 2h-2v-5h2c.83 0 1.5.67 1.5 1.5v2c0 .83-.67 1.5-1.5 1.5zm4-3.5h-1.5v1h1v1.5h-1V14H17v-5h3v1.5z" />
              </svg>
              <span>{downloadingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPNG}
              disabled={downloadingPng}
              className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs sm:text-sm font-bold text-slate-800 shadow-xs hover:bg-slate-50 hover:border-slate-300 transition-all duration-200 cursor-pointer active:scale-98 disabled:opacity-50"
            >
              <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span>{downloadingPng ? 'Exporting...' : 'Export PNG'}</span>
            </button>

            {onClose && !isPage && (
              <button
                type="button"
                onClick={onClose}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                title="Close Studio"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* ================= 2. TOP 4 METRIC / KPI CARDS ================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sps-print-no-show">
          {/* Card 1: TOTAL STUDENTS */}
          <div className="kpi-card-emerald rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                TOTAL STUDENTS LOADED
              </span>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <span className="material-symbols-outlined text-[17px]">school</span>
              </div>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                {effectiveStudents.length.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
              <span className="material-symbols-outlined text-[14px]">check_circle</span>
              <span>{matchingStudents.length} cards in current view</span>
            </div>
          </div>

          {/* Card 2: ACTIVE CLASS & BATCH */}
          <div className="kpi-card-blue rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                ACTIVE CLASS &amp; BATCH
              </span>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                <span className="material-symbols-outlined text-[17px]">groups</span>
              </div>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                {selectedClass === 'all'
                  ? 'All Classes'
                  : selectedClass.startsWith('Class')
                  ? selectedClass
                  : `Class ${selectedClass}`}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-blue-700">
              <span className="material-symbols-outlined text-[14px]">verified</span>
              <span>Section {selectedSection === 'all' ? 'All (A & B)' : selectedSection} · Session 2026–27</span>
            </div>
          </div>

          {/* Card 3: PRINT SPECIFICATION */}
          <div className="kpi-card-amber rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                PRINT SPECIFICATION
              </span>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
                <span className="material-symbols-outlined text-[17px]">aspect_ratio</span>
              </div>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                {cardsPerPage === 9 ? '9 Cards / A4' : '6 Cards / A4'}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-amber-700">
              <span className="material-symbols-outlined text-[14px]">crop</span>
              <span>CR-80 (55×85mm) · {a4Pages.length} Sheet{a4Pages.length > 1 ? 's' : ''} Ready</span>
            </div>
          </div>

          {/* Card 4: ACTIVE TEMPLATE */}
          <div className="kpi-card-purple rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                ACTIVE THEME / FORMAT
              </span>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-100">
                <span className="material-symbols-outlined text-[17px]">palette</span>
              </div>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2 truncate">
              <span className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight truncate">
                {availableTemplates.find((t) => t.id === selectedTemplate)?.name || 'Modern Blue'}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden flex">
                <div className="h-full bg-blue-600 w-3/4 rounded-full"></div>
                <div className="h-full bg-amber-500 w-1/4 rounded-full"></div>
              </div>
              <span className="text-[11px] font-medium text-purple-700">CBSE Format</span>
            </div>
          </div>
        </div>

        {/* ================= 3. HORIZONTAL NAVIGATION TABS ================= */}
        <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-2xs sps-print-no-show">
          <button
            type="button"
            onClick={() => {
              setActiveTab('id_card')
              setCardType('id_card')
            }}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'id_card'
                ? 'bg-[#0d1726] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span className="material-symbols-outlined text-[17px]">badge</span>
            <span>ID Cards Studio</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('admit_card')
              setCardType('admit_card')
            }}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'admit_card'
                ? 'bg-[#0d1726] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span className="material-symbols-outlined text-[17px]">assignment_ind</span>
            <span>Admit Card Studio</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('staff')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'staff'
                ? 'bg-[#0d1726] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span className="material-symbols-outlined text-[17px]">person</span>
            <span>Faculty &amp; Staff ID</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('templates')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'templates'
                ? 'bg-[#0d1726] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <span className="material-symbols-outlined text-[17px]">palette</span>
            <span>Template Gallery</span>
          </button>
        </div>

        {/* Tab 3: Faculty & Staff View */}
        {activeTab === 'staff' && (
          <div className="w-full">
            <StaffBatchIdCardGenerator isPage={true} teachers={teachers} />
          </div>
        )}

        {/* Tab 4: Template Gallery View */}
        {activeTab === 'templates' && (
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-6">
            <div>
              <h2 className="text-lg font-black text-slate-900">Official Document Design Gallery</h2>
              <p className="text-xs text-slate-500 mt-1">
                Select your preferred official Star Public School theme for student ID cards and admit cards.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {availableTemplates.map((tpl) => {
                const isActive = selectedTemplate === tpl.id
                return (
                  <div
                    key={tpl.id}
                    onClick={() => {
                      setSelectedTemplate(tpl.id)
                      if (docContext?.setActiveTemplate) {
                        docContext.setActiveTemplate(cardType, tpl.id)
                      }
                      emitToast('success', `Switched theme to ${tpl.name}`, 'Theme Updated')
                    }}
                    className={`rounded-2xl border p-4 cursor-pointer flex flex-col justify-between ${
                      isActive
                        ? 'border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/20 shadow-md'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {tpl.layout || 'CR-80'}
                        </span>
                        {isActive ? (
                          <span className="bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                            ✓ Active
                          </span>
                        ) : (
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-slate-300"
                            style={{ backgroundColor: tpl.accent || '#071d3f' }}
                          />
                        )}
                      </div>
                      <h3 className="font-extrabold text-sm text-slate-900">{tpl.name}</h3>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed line-clamp-3">
                        {tpl.description}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-600">{tpl.badge || 'CBSE'}</span>
                      <button
                        type="button"
                        className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                          isActive
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {isActive ? 'In Use' : 'Apply'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Tab 1 & 2: ID Cards / Admit Cards Filter & Sheet Display */}
        {(activeTab === 'id_card' || activeTab === 'admit_card') && (
          <>
            {/* ================= 4. FILTER & CONTROL CARD ================= */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-3.5 sps-print-no-show">
              {/* Row 1: Class | Section | Template/Theme | Valid Till */}
              <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 text-xs">
                {/* CLASS */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">CLASS</span>
                  <div className="relative" id="class-dropdown-container">
                    <button
                      type="button"
                      onClick={() => setIsClassDropdownOpen(!isClassDropdownOpen)}
                      className="h-9 inline-flex items-center justify-between gap-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 px-3 text-xs font-semibold text-slate-800 transition cursor-pointer whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-[16px] text-slate-500 shrink-0">school</span>
                      <span>
                        {selectedClass === 'all'
                          ? 'All Classes (All Sections)'
                          : `Class ${selectedClass} (All Sections)`}
                      </span>
                      <svg className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${isClassDropdownOpen ? 'rotate-180 text-blue-600' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.2" d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {isClassDropdownOpen && (
                      <div className="absolute left-0 top-full mt-2 w-56 rounded-2xl border border-slate-200 bg-white shadow-2xl py-2 z-50 animate-in fade-in zoom-in-95 duration-100">
                        <div className="px-3 py-1 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100">
                          Select Class ({matchingStudents.length} shown)
                        </div>
                        <div className="max-h-60 overflow-y-auto py-1">
                          <button
                            type="button"
                            onClick={() => { setSelectedClass('all'); setIsClassDropdownOpen(false); }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-left transition-colors cursor-pointer ${selectedClass === 'all' ? 'bg-[#071d3f] text-white' : 'text-slate-700 hover:bg-slate-50'}`}
                          >
                            <span>All Classes</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${selectedClass === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                              {effectiveStudents.length > 0 ? `${effectiveStudents.length} Students` : 'All'}
                            </span>
                          </button>
                          {[
                            'Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12',
                            ...Object.keys(classCounts).filter((c) => c && !['Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'].includes(c))
                          ].map((c) => {
                            const isSel = selectedClass === c
                            const cLabel = ['Nursery', 'LKG', 'UKG'].includes(c) ? c : c.startsWith('Class') ? c : `Class ${c}`
                            const count = classCounts[c] || 0
                            return (
                              <button
                                key={c}
                                type="button"
                                onClick={() => { setSelectedClass(c); setIsClassDropdownOpen(false); }}
                                className={`w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-left transition-colors cursor-pointer ${isSel ? 'bg-[#071d3f] text-white' : 'text-slate-700 hover:bg-slate-50'}`}
                              >
                                <span>{cLabel}</span>
                                {count > 0 && (
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isSel ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                                    {count}
                                  </span>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <span className="h-5 w-px bg-slate-200 hidden lg:inline-block shrink-0" />

                {/* SECTION */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">SECTION</span>
                  <div className="h-9 inline-flex items-center rounded-xl bg-slate-100 p-0.5 text-xs font-semibold border border-slate-200/60">
                    {['all', 'A', 'B'].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setSelectedSection(sec)}
                        className={`h-8 rounded-lg px-3 text-xs transition-all cursor-pointer inline-flex items-center ${
                          selectedSection === sec
                            ? 'bg-white text-slate-900 shadow-2xs font-bold'
                            : 'text-slate-500 hover:text-slate-800 font-semibold'
                        }`}
                      >
                        {sec === 'all' ? 'All' : sec}
                      </button>
                    ))}
                  </div>
                </div>

                <span className="h-5 w-px bg-slate-200 hidden lg:inline-block shrink-0" />

                {/* TEMPLATE / THEME */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">TEMPLATE / THEME</span>
                  <div className="min-w-[185px]">
                    <ThemedSelect
                      value={selectedTemplate}
                      onChange={(newId) => {
                        setSelectedTemplate(newId)
                        if (docContext?.setActiveTemplate) {
                          docContext.setActiveTemplate(cardType, newId)
                        }
                      }}
                      options={availableTemplates.map((t) => ({ value: t.id, label: `● ${t.name}` }))}
                      className="h-9 px-3 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-800 whitespace-nowrap"
                      menuClassName="min-w-[205px]"
                    />
                  </div>
                </div>

                <span className="h-5 w-px bg-slate-200 hidden lg:inline-block shrink-0" />

                {/* VALID TILL SESSION */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10.5px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">VALID TILL</span>
                  <span className="h-9 inline-flex items-center gap-1.5 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 whitespace-nowrap">
                    <span className="material-symbols-outlined text-[15px] text-slate-400">event</span>
                    March {validTillYear}
                  </span>
                </div>
              </div>

              {/* Row 2: Search Input & Zoom Controls & Grid Density */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                {/* Search Bar */}
                <div className="relative flex-1 min-w-[220px] max-w-md">
                  <svg className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search by student name or roll..."
                    className="h-9 w-full pl-9 pr-8 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {/* Grid layout toggle */}
                  <div className="h-9 inline-flex items-center rounded-xl bg-slate-100 p-0.5 text-xs font-semibold border border-slate-200/60">
                    <button
                      type="button"
                      onClick={() => setCardsPerPage(9)}
                      className={`h-8 rounded-lg px-3 transition-all cursor-pointer inline-flex items-center ${
                        cardsPerPage === 9
                          ? 'bg-white text-slate-900 shadow-2xs font-bold'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      3×3 (9 Cards)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardsPerPage(6)}
                      className={`h-8 rounded-lg px-3 transition-all cursor-pointer inline-flex items-center ${
                        cardsPerPage === 6
                          ? 'bg-white text-slate-900 shadow-2xs font-bold'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      2×3 (6 Cards)
                    </button>
                  </div>

                  {/* Zoom Level Controls */}
                  <div className="h-9 inline-flex items-center rounded-xl bg-slate-100 px-1 text-xs font-semibold border border-slate-200/60">
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.max(75, z - 25))}
                      disabled={zoomLevel <= 75}
                      className="p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                      title="Zoom Out Sheet Preview"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
                      </svg>
                    </button>
                    <span className="px-2 text-xs font-mono font-bold text-slate-700 min-w-[42px] text-center">
                      {zoomLevel}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoomLevel((z) => Math.min(150, z + 25))}
                      disabled={zoomLevel >= 150}
                      className="p-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                      title="Zoom In Sheet Preview"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>

        {/* Cards Scrollable Canvas: Shows each A4 Sheet Page */}
        <div
          id="sps-printable-id-cards-area"
          className="sps-clean-scroll w-full rounded-2xl border border-slate-200/90 bg-slate-100/70 p-3 sm:p-6 lg:p-8 space-y-8 overflow-x-auto overflow-y-auto min-h-[460px] max-h-[calc(100vh-210px)]"
        >
              {matchingStudents.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                  <span className="material-symbols-outlined text-4xl text-slate-300">
                    sentiment_dissatisfied
                  </span>
                  <p className="mt-2 text-sm font-semibold">
                    No student records found matching this class / search.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClass('all')
                      setSearchTerm('')
                    }}
                    className="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    View All Students
                  </button>
                </div>
              ) : (
                a4Pages.map((pageStudents, pageIndex) => (
                  <div key={`page-wrapper-${pageIndex}`} className="sps-sheet-screen-wrapper w-max min-w-full flex flex-col items-center mx-auto">
                    {/* Screen Page Header Badge (Hidden on print) */}
                    <div className="w-[210mm] max-w-full mb-2 flex items-center justify-between px-2 sps-print-no-show">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-[#071d3f] px-2.5 py-0.5 text-xs font-bold text-white">
                          A4 Sheet · Page {pageIndex + 1} of {a4Pages.length}
                        </span>
                        <span className="text-xs font-semibold text-slate-600">
                          ({pageStudents.length} Student Cards · Exact 55mm × 85mm)
                        </span>
                      </div>

                      <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        {cardsPerPage === 9 ? '3 × 3 Grid (9 per sheet)' : '2 × 3 Grid (6 per sheet)'}
                      </span>
                    </div>

                    {/* The Scalable Screen Wrapper for Zoom (sized to actual zoomed dimensions for centered + clean scrolling) */}
                    <div
                      style={{
                        width: `calc(210mm * ${zoomLevel / 100})`,
                        height: `calc(297mm * ${zoomLevel / 100})`,
                      }}
                      className="sps-sheet-zoom-box relative mx-auto shrink-0"
                    >
                      <div
                        style={{
                          transform: zoomLevel === 100 ? 'none' : `scale(${zoomLevel / 100})`,
                          transformOrigin: 'top left',
                        }}
                        className="sps-sheet-zoom-container transition-transform duration-150"
                      >
                        {/* Physical A4 Sheet (210mm x 297mm) */}
                        <div
                          className={`sps-a4-sheet ${cardsPerPage === 9 ? 'sps-grid-density-9' : 'sps-grid-density-6'
                            }`}
                        >
                        {/* The Grid of Cards on this A4 Paper */}
                        <div className={cardsPerPage === 9 ? 'sps-a4-grid-9' : 'sps-a4-grid-6'}>
                          {pageStudents.map((st, idx) => {
                            const cardId = `sps-id-card-${st.Roll || st.roll_no || idx}-${(st.Name || st.name || '').replace(/\s+/g, '')}`
                            return (
                              <div
                                key={st.ID || st.id || idx}
                                className="sps-id-card-cell group cursor-pointer hover:ring-2 hover:ring-blue-600 hover:shadow-lg transition-all"
                                title={`Click to inspect ${st.Name || st.name} full size`}
                                onClick={() => setInspectingStudent(st)}
                              >
                                <div className="sps-card-scaler pointer-events-none">
                                  <StudentIdCard
                                    student={st}
                                    validTill={validTillYear}
                                    orientation={orientation}
                                    cardType={cardType}
                                    templateId={selectedTemplate}
                                    showPrintButton={false}
                                    showCutLines={false}
                                  />
                                </div>

                                {/* On-hover Inspect Pill Badge */}
                                <div className="sps-print-no-show absolute inset-0 bg-[#071d3f]/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity z-20 pointer-events-none">
                                  <span className="bg-[#071d3f] text-white text-[9.5px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full shadow-lg flex items-center gap-1 border border-white/40">
                                    <span className="material-symbols-outlined text-xs text-amber-300">visibility</span>
                                    <span>Inspect Full</span>
                                  </span>
                                </div>

                                {/* On-hover quick single card download button (Hidden on print) */}
                                <div className="sps-print-no-show absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity z-30">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleDownloadSingleCardPNG(st, cardId)
                                    }}
                                    className="h-6 w-6 rounded-full bg-[#071d3f] text-white flex items-center justify-center shadow-md hover:bg-emerald-700 transition-colors"
                                    title="Download this single ID card as PNG"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">
                                      download
                                    </span>
                                  </button>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {/* Full-Resolution Card Inspector Modal */}
      {inspectingStudent && (
        <div
          onClick={() => setInspectingStudent(null)}
          className="sps-inspect-modal-backdrop fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`sps-inspect-modal-shell relative my-auto w-full ${
              cardType === 'admit_card' ? 'max-w-6xl' : 'max-w-4xl'
            } max-h-[94vh] overflow-hidden bg-white rounded-3xl shadow-2xl border border-slate-200 flex flex-col animate-in fade-in zoom-in-95 duration-150`}
          >
            {/* Modal Header */}
            <div className="sps-print-no-show w-full flex items-center justify-between px-5 py-3 border-b border-slate-200/80 shrink-0 bg-white">
              <div className="flex flex-wrap items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <h3 className="text-base font-bold text-slate-900 tracking-tight">
                  {inspectingStudent.Name || inspectingStudent.name}
                </h3>
                <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200/80">
                  Roll #{inspectingStudent.Roll || inspectingStudent.roll_no || '0'} · Class {inspectingStudent.Class || inspectingStudent.class}
                  {(inspectingStudent.Section || inspectingStudent.section) ? ` (${inspectingStudent.Section || inspectingStudent.section})` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setInspectingStudent(null)}
                className="h-8 w-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center font-bold transition-colors cursor-pointer shrink-0"
                title="Close Preview"
              >
                ✕
              </button>
            </div>

            {/* Two-Column Body: Card Preview Left | Spec & Actions Right */}
            <div className="sps-clean-scroll flex-1 overflow-y-auto p-3.5 sm:p-5 grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_310px] gap-5 items-stretch">
              {/* Left: Native Card Display (fit-scaled smoothly for wide Admit Cards) */}
              <div className="sps-inspect-modal-stage sps-clean-scroll min-w-0 w-full p-3 sm:p-4 bg-slate-100/80 rounded-2xl border border-slate-200/90 flex items-start justify-center shadow-inner overflow-auto max-h-[76vh]">
                {cardType === 'admit_card' ? (
                  <div className="mx-auto shrink-0" style={{ width: '560px', height: '770px' }}>
                    <div
                      id="inspector-card-target"
                      className="shadow-xl rounded-xl origin-top-left"
                      style={{ width: '800px', transform: 'scale(0.7)' }}
                    >
                      <StudentIdCard
                        student={inspectingStudent}
                        validTill={validTillYear}
                        orientation={orientation}
                        cardType={cardType}
                        templateId={selectedTemplate}
                        showPrintButton={false}
                        showCutLines={false}
                      />
                    </div>
                  </div>
                ) : (
                  <div id="inspector-card-target" className="shadow-xl rounded-[18px] my-auto shrink-0">
                    <StudentIdCard
                      student={inspectingStudent}
                      validTill={validTillYear}
                      orientation={orientation}
                      cardType={cardType}
                      templateId={selectedTemplate}
                      showPrintButton={false}
                      showCutLines={false}
                    />
                  </div>
                )}
              </div>

              {/* Right: Details, Dimensions & Action Controls */}
              <div className="sps-print-no-show flex flex-col justify-between gap-4 min-w-0">
                <div className="space-y-3.5">
                  {/* Card Overview Metadata */}
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2.5">
                    <p className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
                      Card Details
                    </p>
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <span className="text-[11px] text-slate-400 block">Student Name</span>
                        <span className="font-semibold text-slate-800 truncate block">
                          {inspectingStudent.Name || inspectingStudent.name || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Class &amp; Roll</span>
                        <span className="font-semibold text-slate-800 block">
                          {inspectingStudent.Class || inspectingStudent.class || '—'} · #{inspectingStudent.Roll || inspectingStudent.roll_no || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Card Type</span>
                        <span className="font-semibold text-slate-800 block">
                          {cardType === 'admit_card' ? 'Admit Card' : 'Identity Card'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Theme / Valid Till</span>
                        <span className="font-semibold text-slate-800 truncate block">
                          {availableTemplates.find((t) => t.id === selectedTemplate)?.name || 'Default'} · {validTillYear}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Specification Box */}
                  <div className="rounded-2xl border border-blue-200/70 bg-blue-50/50 p-4 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-blue-700">
                      <span className="material-symbols-outlined text-[15px]">aspect_ratio</span>
                      <span>Print Specification</span>
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-slate-900">
                      {cardType === 'admit_card' ? 'Standard A4 Hall Ticket' : 'Standard CR-80 PVC Dimensions'}
                    </p>
                    <p className="text-xs text-slate-600 font-medium">
                      {cardType === 'admit_card'
                        ? 'A4 Portrait Layout · 800px × 1100px (High-DPI Export Ready)'
                        : '54mm × 85.6mm · 350px × 541px (High-DPI Export Ready)'}
                    </p>
                  </div>
                </div>

                {/* Right-Side Action Buttons */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleDownloadSingleCardPNG(inspectingStudent, 'inspector-card-target')}
                    className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer active:scale-98"
                  >
                    <span className="material-symbols-outlined text-[18px]">download</span>
                    <span>Download Ultra-HD PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintScope('single')
                      window.focus()
                      setTimeout(() => window.print(), 100)
                    }}
                    className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer active:scale-98"
                  >
                    <span className="material-symbols-outlined text-[18px] text-slate-600">print</span>
                    <span>Print Card</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default BatchIdCardGenerator
