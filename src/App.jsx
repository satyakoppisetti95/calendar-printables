import { useState, useRef, useEffect } from 'react'
import html2canvas from 'html2canvas-pro'
import jsPDF from 'jspdf'

function App() {
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [uploadedImage, setUploadedImage] = useState(null)
  const [imagePosition, setImagePosition] = useState({ x: 50, y: 50 }) // Store as percentages for object-position
  const [isDragging, setIsDragging] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const [fitDirection, setFitDirection] = useState(null) // 'width' or 'height'
  const [isChrome, setIsChrome] = useState(true)
  const [isMobile, setIsMobile] = useState(false)
  const calendarRef = useRef(null)
  const fileInputRef = useRef(null)
  const imageContainerRef = useRef(null)
  const dragStartRef = useRef({ x: 0, y: 0, startX: 50, startY: 50 })

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]

  const years = Array.from({ length: 50 }, (_, i) => new Date().getFullYear() - 10 + i)

  const getDaysInMonth = (month, year) => {
    return new Date(year, month, 0).getDate()
  }

  const getFirstDayOfMonth = (month, year) => {
    return new Date(year, month - 1, 1).getDay()
  }

  const generateCalendar = () => {
    const daysInMonth = getDaysInMonth(selectedMonth, selectedYear)
    const firstDay = getFirstDayOfMonth(selectedMonth, selectedYear)
    const days = []

    // Get previous month's last days
    const prevMonth = selectedMonth === 1 ? 12 : selectedMonth - 1
    const prevYear = selectedMonth === 1 ? selectedYear - 1 : selectedYear
    const daysInPrevMonth = getDaysInMonth(prevMonth, prevYear)

    // Add previous month's days
    for (let i = firstDay - 1; i >= 0; i--) {
      days.push({ day: daysInPrevMonth - i, isCurrentMonth: false })
    }

    // Add current month's days
    for (let day = 1; day <= daysInMonth; day++) {
      days.push({ day, isCurrentMonth: true })
    }

    // Fill remaining cells to complete 6 weeks (42 days)
    const remainingDays = 42 - days.length
    for (let day = 1; day <= remainingDays; day++) {
      days.push({ day, isCurrentMonth: false })
    }

    return days
  }

  const handleImageUpload = (e) => {
    const file = e.target.files[0]
    if (file && file.type.startsWith('image/')) {
      // Clear any existing image styles before loading new one
      const container = imageContainerRef.current
      if (container) {
        const existingImg = container.querySelector('img')
        if (existingImg) {
          existingImg.style.transform = ''
          existingImg.style.width = ''
          existingImg.style.height = ''
          existingImg.style.objectFit = ''
        }
      }
      
      const reader = new FileReader()
      reader.onloadend = () => {
        setUploadedImage(reader.result)
        const centerPos = { x: 50, y: 50 }
        setImagePosition(centerPos) // Reset position to center when new image is uploaded
        setImageLoaded(false) // Reset loaded state
        setFitDirection(null) // Reset fit direction
        setIsDragging(false) // Reset dragging state
      }
      reader.readAsDataURL(file)
    }
  }

  const handleImageLoad = (e) => {
    const img = e.target
    const container = imageContainerRef.current
    if (!container) return

    // Reset all transforms and styles first
    img.style.transform = ''
    img.style.width = ''
    img.style.height = ''
    img.style.objectFit = ''

    const containerRect = container.getBoundingClientRect()
    const containerWidth = containerRect.width || container.offsetWidth
    const containerHeight = containerRect.height || container.offsetHeight
    
    const imageAspectRatio = img.naturalWidth / img.naturalHeight
    const containerAspectRatio = containerWidth / containerHeight

    // Determine if image fits by width or height
    // If image is taller relative to container, fit by width (fill width, drag vertically)
    // If image is wider relative to container, fit by height (fill height, drag horizontally)
    if (imageAspectRatio < containerAspectRatio) {
      // Image is taller (portrait) - fit by width, fill width, can drag vertically
      setFitDirection('width')
      // Ensure image overflows by setting explicit height
      const scale = containerWidth / img.naturalWidth
      const scaledHeight = img.naturalHeight * scale
      if (scaledHeight > containerHeight) {
        const overflow = scaledHeight - containerHeight
        img.style.width = '100%'
        img.style.height = `${scaledHeight}px`
        // Start at center (50%) = -overflow/2
        const initialTranslate = -overflow / 2
        img.style.transform = `translateY(${initialTranslate}px)`
      } else {
        // Image fits completely, no dragging needed
        img.style.width = '100%'
        img.style.height = 'auto'
        img.style.objectFit = 'cover'
      }
    } else {
      // Image is wider (landscape) - fit by height, fill height, can drag horizontally
      setFitDirection('height')
      // Ensure image overflows by setting explicit width
      const scale = containerHeight / img.naturalHeight
      const scaledWidth = img.naturalWidth * scale
      if (scaledWidth > containerWidth) {
        const overflow = scaledWidth - containerWidth
        img.style.width = `${scaledWidth}px`
        img.style.height = '100%'
        // Start at center (50%) = -overflow/2
        const initialTranslate = -overflow / 2
        img.style.transform = `translateX(${initialTranslate}px)`
      } else {
        // Image fits completely, no dragging needed
        img.style.width = 'auto'
        img.style.height = '100%'
        img.style.objectFit = 'cover'
      }
    }
    
    // Reset position to center
    setImagePosition({ x: 50, y: 50 })
    // Reset dragStartRef to match initial centered position
    dragStartRef.current = { x: 0, y: 0, startX: 50, startY: 50 }
    setImageLoaded(true)
  }

  const handleMouseDown = (e) => {
    // Use a function to get current state values
    // Check if we're clicking on the image container (not the placeholder)
    const container = imageContainerRef.current
    if (!container) return
    
    // Get the current state by checking if image exists in DOM
    const img = container.querySelector('img')
    const hasImage = !!img && img.src
    
    if (!uploadedImage || !imageLoaded || !fitDirection) {
      return
    }
    // Don't start dragging if clicking on the change image button
    if (e.target.closest('button')) return
    e.preventDefault()
    
    // Store the initial mouse position and starting image position
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startX: imagePosition.x,
      startY: imagePosition.y
    }
    
    // Attach event listeners immediately (don't wait for state update)
    const handleMouseMove = (moveEvent) => {
      moveEvent.preventDefault()
      moveEvent.stopPropagation()
      
      if (!container) return
      const imgElement = container.querySelector('img')
      if (!imgElement) return
      
      const containerRect = container.getBoundingClientRect()
      const containerHeight = containerRect.height || container.offsetHeight
      const containerWidth = containerRect.width || container.offsetWidth
      
      if (imgElement.naturalWidth === 0 || imgElement.naturalHeight === 0) return
      if (containerHeight === 0 || containerWidth === 0) return
      
      if (fitDirection === 'width') {
        const scale = containerWidth / imgElement.naturalWidth
        const scaledImageHeight = imgElement.naturalHeight * scale
        const overflow = scaledImageHeight - containerHeight
        
        if (overflow > 0) {
          const deltaY = moveEvent.clientY - dragStartRef.current.y
          // Calculate position in pixels
          // When showing top of image: translateY = 0
          // When showing bottom of image: translateY = -overflow
          // Dragging down (positive deltaY) should show more bottom (image moves down, translateY becomes less negative)
          // Dragging up (negative deltaY) should show more top (image moves up, translateY becomes more negative)
          const maxTranslate = -overflow
          // Convert startY percentage (0-100) to translate value
          // startY = 0 means top (translateY = 0)
          // startY = 100 means bottom (translateY = -overflow)
          const startTranslate = (dragStartRef.current.startY / 100) * maxTranslate
          // Dragging down (positive deltaY) should show more bottom, so increase translateY (make less negative)
          const newTranslate = startTranslate + deltaY
          const clampedTranslate = Math.max(maxTranslate, Math.min(0, newTranslate))
          
          // Convert translate back to percentage for state
          // translateY = 0 → 0% (top), translateY = -overflow → 100% (bottom)
          const clampedY = Math.abs((clampedTranslate / maxTranslate) * 100)
          const newPos = { x: 50, y: clampedY }
          setImagePosition(newPos)
          
          // Use transform for more reliable movement
          imgElement.style.transform = `translateY(${clampedTranslate}px)`
          
          // Update dragStart for next frame to prevent jumps
          dragStartRef.current = {
            ...dragStartRef.current,
            y: moveEvent.clientY,
            startY: clampedY
          }
        }
      } else {
        const scale = containerHeight / imgElement.naturalHeight
        const scaledImageWidth = imgElement.naturalWidth * scale
        const overflow = scaledImageWidth - containerWidth
        
        if (overflow > 0) {
          const deltaX = moveEvent.clientX - dragStartRef.current.x
          // Calculate position in pixels
          // When showing left of image: translateX = 0
          // When showing right of image: translateX = -overflow
          // Dragging right (positive deltaX) should show more right (image moves right, translateX becomes less negative)
          // Dragging left (negative deltaX) should show more left (image moves left, translateX becomes more negative)
          const maxTranslate = -overflow
          // Convert startX percentage (0-100) to translate value
          // startX = 0 means left (translateX = 0)
          // startX = 100 means right (translateX = -overflow)
          const startTranslate = (dragStartRef.current.startX / 100) * maxTranslate
          // Dragging right (positive deltaX) should show more right, so increase translateX (make less negative)
          const newTranslate = startTranslate + deltaX
          const clampedTranslate = Math.max(maxTranslate, Math.min(0, newTranslate))
          
          // Convert translate back to percentage for state
          // translateX = 0 → 0% (left), translateX = -overflow → 100% (right)
          const clampedX = Math.abs((clampedTranslate / maxTranslate) * 100)
          const newPos = { x: clampedX, y: 50 }
          setImagePosition(newPos)
          
          // Use transform for more reliable movement
          imgElement.style.transform = `translateX(${clampedTranslate}px)`
          
          // Update dragStart for next frame to prevent jumps
          dragStartRef.current = {
            ...dragStartRef.current,
            x: moveEvent.clientX,
            startX: clampedX
          }
        }
      }
    }

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      setIsDragging(false)
    }

    // Attach listeners immediately
    document.addEventListener('mousemove', handleMouseMove, { passive: false })
    document.addEventListener('mouseup', handleMouseUp)
    setIsDragging(true)
  }

  // Detect browser and device type
  useEffect(() => {
    // Check if browser is Chrome
    const userAgent = navigator.userAgent.toLowerCase()
    const isChromeBrowser = /chrome/.test(userAgent) && !/edg|opr|brave/.test(userAgent)
    setIsChrome(isChromeBrowser)

    // Check if device is mobile/phone
    const checkMobile = () => {
      const isMobileDevice = window.innerWidth <= 768 || /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(userAgent)
      setIsMobile(isMobileDevice)
    }
    
    checkMobile()
    window.addEventListener('resize', checkMobile)
    
    return () => {
      window.removeEventListener('resize', checkMobile)
    }
  }, [])

  // Add global mouse event listeners
  useEffect(() => {
    if (!isDragging) {
      return
    }

    const handleMouseMove = (e) => {
      e.preventDefault()
      e.stopPropagation()
      
      if (!uploadedImage || !fitDirection) {
        return
      }
      
      const container = imageContainerRef.current
      if (!container) return
      
      const img = container.querySelector('img')
      if (!img) return
      
      // Get container dimensions - use getBoundingClientRect for more reliable values
      const containerRect = container.getBoundingClientRect()
      const containerHeight = containerRect.height || container.offsetHeight
      const containerWidth = containerRect.width || container.offsetWidth
      
      // Wait for image to load to get natural dimensions
      if (img.naturalWidth === 0 || img.naturalHeight === 0) return
      
      // Ensure we have valid container dimensions
      if (containerHeight === 0 || containerWidth === 0) {
        return
      }
      
      if (fitDirection === 'width') {
        // Image fits by width - can drag vertically
        // Calculate the actual scaled image height
        const scale = containerWidth / img.naturalWidth
        const scaledImageHeight = img.naturalHeight * scale
        const overflow = scaledImageHeight - containerHeight
        
        if (overflow > 0) {
          // Calculate how much we've dragged in pixels
          const deltaY = e.clientY - dragStartRef.current.y
          
          // Convert pixel movement to percentage for object-position
          // Dragging down (positive deltaY) should show more top (decrease percentage)
          // Dragging up (negative deltaY) should show more bottom (increase percentage)
          // Map container height to 100% range - dragging full height = 100% change
          const sensitivity = 100 / containerHeight
          const newY = dragStartRef.current.startY - (deltaY * sensitivity)
          // Clamp between 0% (top) and 100% (bottom)
          const clampedY = Math.max(0, Math.min(100, newY))
          const newPos = { x: 50, y: clampedY }
          setImagePosition(newPos)
          
          // Force immediate update by directly setting the style
          const imgElement = container.querySelector('img')
          if (imgElement) {
            imgElement.style.objectPosition = `center ${clampedY}%`
          }
        }
      } else {
        // Image fits by height - can drag horizontally
        // Calculate how much we've dragged in pixels
        const deltaX = e.clientX - dragStartRef.current.x
        // Convert pixel movement to percentage for object-position
        // Dragging right (positive deltaX) should show more left (decrease percentage)
        // Dragging left (negative deltaX) should show more right (increase percentage)
        // Map container width to 100% range - dragging full width = 100% change
        const sensitivity = 100 / containerWidth
        const newX = dragStartRef.current.startX - (deltaX * sensitivity)
        // Clamp between 0% (left) and 100% (right)
        const clampedX = Math.max(0, Math.min(100, newX))
        const newPos = { x: clampedX, y: 50 }
        setImagePosition(newPos)
        // Force immediate update by directly setting the style
        const img = container.querySelector('img')
        if (img) {
          img.style.objectPosition = `${clampedX}% center`
        }
      }
    }

    const handleMouseUp = () => {
      setIsDragging(false)
    }

    document.addEventListener('mousemove', handleMouseMove, { passive: false })
    document.addEventListener('mouseup', handleMouseUp)
    
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDragging, fitDirection, uploadedImage])

  const handleDownload = async () => {
    if (!calendarRef.current) return

    const canvas = await html2canvas(calendarRef.current, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff'
    })

    // A4 dimensions in pixels at 96 DPI: 794 x 1123
    // A4 dimensions in mm: 210 x 297
    const pdf = new jsPDF('portrait', 'mm', 'a4')
    const imgData = canvas.toDataURL('image/png')
    
    pdf.addImage(imgData, 'PNG', 0, 0, 210, 297)
    pdf.save(`calendar-${months[selectedMonth - 1]}-${selectedYear}.pdf`)
  }

  const handlePrint = () => {
    window.print()
  }

  const calendarDays = generateCalendar()
  const weekDays = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

  return (
    <div className="min-h-screen bg-stone-50 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Browser Warning */}
        {!isChrome && (
          <div className="mb-4 bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded-lg no-print">
            <div className="flex items-start">
              <svg className="w-5 h-5 text-yellow-400 mt-0.5 mr-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <div>
                <p className="text-sm font-medium text-yellow-800">
                  This application works better in Chrome browser for the best experience.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Warning */}
        {isMobile && (
          <div className="mb-4 bg-blue-50 border-l-4 border-blue-400 p-4 rounded-lg no-print">
            <div className="flex items-start">
              <svg className="w-5 h-5 text-blue-400 mt-0.5 mr-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <div>
                <p className="text-sm font-medium text-blue-800">
                  This application works best on laptop or desktop devices for optimal functionality.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="bg-orange-500 rounded-lg px-6 py-4 flex items-center gap-3 no-print">
          <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
            <circle cx="8" cy="8" r="2.5" />
            <circle cx="16" cy="8" r="2.5" />
            <circle cx="12" cy="16" r="2.5" />
            <path d="M8 8 Q12 12 16 8" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <path d="M8 8 Q12 12 12 16" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <path d="M16 8 Q12 12 12 16" stroke="currentColor" strokeWidth="1.5" fill="none" />
          </svg>
          <h1 className="text-2xl font-semibold text-white">Photo Calendar Creator</h1>
        </div>

        {/* Content Card */}
        <div className="bg-white rounded-lg shadow-lg p-6 no-print">
          {/* Month and Year Dropdowns with Action Buttons */}
          <div className="mb-6 flex gap-4 items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">Month</label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              {months.map((month, index) => (
                <option key={index} value={index + 1}>{month}</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-2">Year</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              {years.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleDownload}
              className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-2 rounded-lg flex items-center gap-2 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Download as PDF
            </button>
            <button
              onClick={handlePrint}
              className="bg-stone-200 hover:bg-stone-300 text-gray-800 px-6 py-2 rounded-lg flex items-center gap-2 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              Print
            </button>
          </div>
        </div>

          {/* A4 Calendar Sheet */}
          <div
            ref={calendarRef}
            className="calendar-sheet bg-white shadow-md mx-auto"
            style={{
              width: '210mm',
              height: '297mm',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
          {/* Top Half - Image Section (exactly half of A4: 148.5mm) */}
          <div 
            ref={imageContainerRef}
            className="border-b-2 border-gray-200 flex items-center justify-center bg-stone-50 relative overflow-hidden"
            style={{ 
              height: '148.5mm',
              cursor: uploadedImage && imageLoaded && fitDirection 
                ? (isDragging 
                  ? (fitDirection === 'width' ? 'ns-resize' : 'ew-resize')
                  : (fitDirection === 'width' ? 'ns-resize' : 'ew-resize'))
                : 'default'
            }}
            onMouseDown={handleMouseDown}
          >
            {!uploadedImage && (
              <div className="absolute inset-4 border-2 border-dashed border-gray-300 rounded-lg pointer-events-none"></div>
            )}
            {uploadedImage ? (
              <div className="w-full h-full relative group overflow-hidden">
                <div 
                  className="w-full h-full"
                  style={{
                    position: 'relative',
                    overflow: 'hidden'
                  }}
                >
                  <img
                    src={uploadedImage}
                    alt="Uploaded"
                    onLoad={handleImageLoad}
                    style={{
                      width: fitDirection === 'width' ? '100%' : 'auto',
                      height: fitDirection === 'height' ? '100%' : 'auto',
                      minWidth: fitDirection === 'width' ? '100%' : 'auto',
                      minHeight: fitDirection === 'height' ? '100%' : 'auto',
                      maxWidth: 'none',
                      maxHeight: 'none',
                      objectFit: 'cover',
                      objectPosition: fitDirection === 'width' ? 'center top' : 'left center',
                      userSelect: 'none',
                      pointerEvents: 'none',
                      display: 'block',
                      willChange: 'transform'
                    }}
                    draggable={false}
                  />
                </div>
                {imageLoaded && fitDirection && (
                  <div className="absolute bottom-2 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-50 text-white text-xs px-3 py-1 rounded pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
                    {fitDirection === 'width' ? 'Drag vertically to adjust' : 'Drag horizontally to adjust'}
                  </div>
                )}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute top-4 right-4 bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg transition-colors opacity-0 group-hover:opacity-100 shadow-lg z-10"
                >
                  Change Image
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </div>
            ) : (
              <div className="text-center p-8 relative z-10">
                <svg
                  className="w-24 h-24 mx-auto mb-4 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <p className="text-gray-600 mb-2">Select Your Photo</p>
                <p className="text-sm text-gray-500 mb-4">Add a special memory to your calendar.</p>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-orange-500 hover:bg-orange-600 text-white px-6 py-2 rounded-lg transition-colors"
                >
                  Select Image
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </div>
            )}
          </div>

          {/* Bottom Half - Calendar Section */}
          <div className="flex flex-col overflow-hidden" style={{ height: '148.5mm', maxHeight: '148.5mm' }}>
            <div className="flex justify-between items-center px-12 mb-6 mt-6">
              <h1 className="text-4xl font-bold text-gray-800">
                {months[selectedMonth - 1].toUpperCase()}
              </h1>
              <h2 className="text-2xl font-bold text-gray-800">
                {selectedYear}
              </h2>
            </div>
            
            {/* Calendar Grid */}
            <div className="flex-1 px-12 pb-12 flex flex-col min-h-0" style={{ height: 'calc(148.5mm - 100px)' }}>
              {/* Week Days Header */}
              <div className="grid grid-cols-7 gap-3 mb-4" style={{ height: '48px' }}>
                {weekDays.map((day, index) => (
                  <div
                    key={index}
                    className="text-center font-bold text-white text-base flex items-center justify-center bg-black rounded-full w-9 h-9 mx-auto"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Calendar Days */}
              <div className="grid grid-cols-7 gap-2 flex-1" style={{ gridTemplateRows: 'repeat(6, 1fr)' }}>
                {calendarDays.map((dayObj, index) => {
                  const { day, isCurrentMonth } = dayObj

                  return (
                    <div
                      key={index}
                      className={`
                        text-base
                        flex items-center justify-center
                        ${isCurrentMonth ? 'text-gray-800' : 'text-gray-400'}
                        ${isCurrentMonth ? 'font-medium' : 'font-normal'}
                      `}
                    >
                      {day}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
          </div>

          {/* Friendly Explanation Section */}
          <div className="mt-12 mb-8 px-4 no-print">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 max-w-3xl mx-auto">
              <div className="text-center">
                <h2 className="text-xl font-semibold text-gray-800 mb-3">
                  ✨ Your Privacy Matters
                </h2>
                <p className="text-gray-600 leading-relaxed mb-4">
                  Everything you create here happens right in your browser using the power of HTML and modern web technologies. 
                  Your photos never leave your device—they're processed locally, so you can create beautiful calendars with complete peace of mind.
                </p>
                <p className="text-gray-600 leading-relaxed">
                  <span className="font-medium text-gray-800">Coming soon:</span> More templates and styles to make your calendars even more special! 
                  We're constantly working on new designs to help you create the perfect calendar for your needs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
