const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxmt__7KttIdFizF53CJJQ0oIU57jpEsKnJiYMi4_L6aebpSaFECq_-7SEDp4gIz-1auA/exec";

let servicesList = [];
let combosList = [];
let barbersList = [];

document.addEventListener("DOMContentLoaded", () => {
  // Fast parallel initial load
  loadInitialData();

  const dateInput = document.getElementById("date");
  if (dateInput) {
    const todayStr = formatYYYYMMDD(new Date());
    dateInput.min = todayStr;
    if (!dateInput.value) {
      dateInput.value = todayStr;
    }
  }

  // Event listeners with booking message cleanup
  document.getElementById("service")?.addEventListener("change", () => {
    clearBookingMessage();
    handleServiceChange();
    loadSlots();
  });

  document.getElementById("designer")?.addEventListener("change", () => {
    clearBookingMessage();
    loadSlots();
  });

  document.getElementById("date")?.addEventListener("change", () => {
    clearBookingMessage();
    loadSlots();
  });

  document.getElementById("bookingForm")?.addEventListener("submit", handleBookingSubmit);
});

/* Helper: Clear Message Area */
function clearBookingMessage() {
  const msg = document.getElementById("bookingMessage");
  if (msg) {
    msg.innerHTML = "";
    msg.textContent = "";
  }
}

/* JSONP Helper */
function fetchJSONP(url, callbackName) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const uniqueCallback = callbackName + "_" + Math.floor(Math.random() * 100000);

    window[uniqueCallback] = (data) => {
      resolve(data);
      if (script.parentNode) document.body.removeChild(script);
      delete window[uniqueCallback];
    };

    script.src = url + (url.includes("?") ? "&" : "?") + "callback=" + uniqueCallback;
    script.onerror = () => {
      if (script.parentNode) document.body.removeChild(script);
      delete window[uniqueCallback];
      reject(new Error("Network Error"));
    };
    document.body.appendChild(script);
  });
}

function parseSheetDate(dateStr) {
  if (!dateStr) return null;
  if (dateStr instanceof Date) {
    return new Date(dateStr.getFullYear(), dateStr.getMonth(), dateStr.getDate());
  }

  const str = String(dateStr).trim();
  const parts = str.split("/");
  
  if (parts.length === 3) {
    let day = parseInt(parts[0], 10);
    let month = parseInt(parts[1], 10) - 1;
    let year = parseInt(parts[2], 10);
    if (year < 100) year += 2000;
    return new Date(year, month, day);
  }

  const dashParts = str.split("-");
  if (dashParts.length === 3) {
    let year = parseInt(dashParts[0], 10);
    let month = parseInt(dashParts[1], 10) - 1;
    let day = parseInt(dashParts[2], 10);
    return new Date(year, month, day);
  }

  const d = new Date(str);
  return isNaN(d) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatYYYYMMDD(dateObj) {
  if (!dateObj || isNaN(dateObj)) return "";
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return 0;
  
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3] ? match[3].toUpperCase() : null;

  if (period === "PM" && hours < 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;

  return hours * 60 + minutes;
}

/* Parallel Initial Load Execution */
async function loadInitialData() {
  const comboContainer = document.getElementById("comboCards");
  const serviceContainer = document.getElementById("serviceCards");

  try {
    const [combosRes, servicesRes, barbersRes] = await Promise.allSettled([
      fetchJSONP(`${SCRIPT_URL}?action=getCombos`, "getCombosCB"),
      fetchJSONP(`${SCRIPT_URL}?action=getServices`, "getServicesCB"),
      fetchJSONP(`${SCRIPT_URL}?action=getBarbers`, "getBarbersCB")
    ]);

    if (combosRes.status === "fulfilled" && combosRes.value?.success) {
      combosList = combosRes.value.combos || [];
      renderComboCards();
      renderHeroComboCard();
    } else if (comboContainer) {
      comboContainer.innerHTML = `<p class="slot-info">Unable to load combos.</p>`;
    }

    if (servicesRes.status === "fulfilled" && servicesRes.value?.success) {
      servicesList = servicesRes.value.services || [];
      renderServiceCards();
    } else if (serviceContainer) {
      serviceContainer.innerHTML = `<p class="slot-info">Unable to load services.</p>`;
    }

    if (barbersRes.status === "fulfilled" && barbersRes.value?.success) {
      barbersList = barbersRes.value.barbers || [];
      populateBarberSelect();
    }

    // Populate service dropdown in a single pass after fetching
    populateServiceSelect();

  } catch (e) {
    console.error("Error during initial load:", e);
  }
}

/* Optimized Barber Dropdown Population */
function populateBarberSelect() {
  const select = document.getElementById("designer");
  if (!select) return;

  const fragment = document.createDocumentFragment();
  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "Select Barber / Stylist";
  fragment.appendChild(defaultOption);

  barbersList.forEach(b => {
    const opt = document.createElement("option");
    opt.value = b.barber;
    opt.textContent = b.barber;
    fragment.appendChild(opt);
  });

  select.innerHTML = "";
  select.appendChild(fragment);
}

/* Render All Combo Cards */
function renderComboCards() {
  const container = document.getElementById("comboCards");
  if (!container) return;

  if (combosList.length === 0) {
    container.innerHTML = `<p class="slot-info">No combo offers available.</p>`;
    return;
  }

  const fragment = document.createDocumentFragment();

  combosList.forEach(c => {
    const card = document.createElement("div");
    card.className = "service-card combo-card";

    const title = c.title || "COMBO OFFER";
    const rawDesc = String(c.description || "");
    const price = c.price;
    const offerPrice = c.offerPrice || price;
    const duration = c.duration;
    const validFrom = c.validFrom;
    const validTill = c.validTill;

    const cleanDesc = rawDesc ? rawDesc.replace(/\+/g, " + ") : "Premium combo offer";
    const originalPrice = (price && Number(price) > Number(offerPrice)) 
      ? `<span class="old-price">₹${price}</span>` 
      : "";

    let validityBadge = "";
    if (validFrom && validTill) {
      validityBadge = `<p class="validity-info">📅 Valid: ${validFrom} - ${validTill}</p>`;
    }

    card.innerHTML = `
      <h3>${title}</h3>
      <p class="subtitle">${cleanDesc}</p>
      <div class="price-box">
        ${originalPrice}
        <span class="main-price">₹${offerPrice}</span>
      </div>
      <p class="duration">⏱ ${duration} mins</p>
      ${validityBadge}
    `;

    card.onclick = () => selectServiceForBooking(`[COMBO] ${title}`);
    fragment.appendChild(card);
  });

  container.innerHTML = "";
  container.appendChild(fragment);
}

/* Render Hero Combo Card */
function renderHeroComboCard() {
  const container = document.getElementById("heroComboCard");
  const highlightsContainer = document.getElementById("heroBannerHighlights");
  if (!container) return;

  const combo4 = combosList.find(c => {
    const titleVal = String(c.title || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    return titleVal.includes("combo4") || titleVal.includes("combocool");
  }) || combosList[combosList.length - 1];

  if (!combo4) return;

  const title = combo4.title || "COMBO - 4";
  const rawDesc = String(combo4.description || "");
  const price = combo4.price;
  const offerPrice = combo4.offerPrice || price;
  const duration = combo4.duration || "50";
  const validFrom = combo4.validFrom;
  const validTill = combo4.validTill;

  const featuresList = rawDesc ? rawDesc.split("+").map(item => `<li>✓ ${item.trim()}</li>`).join("") : "";
  const formattedDesc = rawDesc ? rawDesc.replace(/\+/g, " + ") : "";

  let discountTag = "";
  if (price && offerPrice && Number(price) > Number(offerPrice)) {
    const savePercent = Math.round(((Number(price) - Number(offerPrice)) / Number(price)) * 100);
    discountTag = `<span class="anniv-discount-tag">SAVE ${savePercent}%</span>`;
  }

  if (highlightsContainer) {
    highlightsContainer.innerHTML = `
      <div class="anniv-highlight-card">
        <span>⏱ <b>${duration} Mins</b> Full Service</span>
      </div>
      ${(validFrom && validTill) ? `
      <div class="anniv-highlight-card">
        <span>📅 Valid: <b>${validFrom} - ${validTill}</b></span>
      </div>` : ""}
    `;
  }

  container.innerHTML = `
    <div class="anniv-card-box">
      <span class="anniv-card-tag">3RD ANNIVERSARY</span>
      <h3 class="anniv-card-heading">${title}</h3>
      <p class="anniv-card-desc">${formattedDesc}</p>
      
      <div class="anniv-price-container">
        ${price ? `<span class="anniv-old-price">₹${price}</span>` : ""}
        <span class="anniv-main-price">₹${offerPrice}</span>
        ${discountTag}
      </div>

      <ul class="anniv-features-list">
        ${featuresList}
      </ul>

      <button type="button" class="anniv-card-btn" onclick="selectServiceForBooking('[COMBO] ${title}')">
        Book This Combo
      </button>
    </div>
  `;
}

function renderServiceCards() {
  const container = document.getElementById("serviceCards");
  if (!container) return;

  if (servicesList.length === 0) {
    container.innerHTML = `<p class="slot-info">No services available.</p>`;
    return;
  }

  const fragment = document.createDocumentFragment();

  servicesList.forEach(s => {
    const card = document.createElement("div");
    card.className = "service-card";

    const title = s.service || "Service";
    const desc = "Premium grooming service.";
    const price = s.price;
    const offerPrice = s.offerPrice || price;
    const duration = s.duration;

    const originalPrice = (price && Number(price) > Number(offerPrice)) 
      ? `<span class="old-price">₹${price}</span>` 
      : "";

    card.innerHTML = `
      <h3>${title}</h3>
      <p class="subtitle">${desc}</p>
      <div class="price-box">
        ${originalPrice}
        <span class="main-price">₹${offerPrice}</span>
      </div>
      <p class="duration">⏱ ${duration} mins</p>
    `;

    card.onclick = () => selectServiceForBooking(title);
    fragment.appendChild(card);
  });

  container.innerHTML = "";
  container.appendChild(fragment);
}

/* Fast Single-Pass Service Selector Population */
function populateServiceSelect() {
  const select = document.getElementById("service");
  if (!select) return;

  const currentSelection = select.value;
  const fragment = document.createDocumentFragment();

  const defaultOpt = document.createElement("option");
  defaultOpt.value = "";
  defaultOpt.textContent = "Select Service / Combo";
  fragment.appendChild(defaultOpt);

  if (combosList.length > 0) {
    const comboGroup = document.createElement("optgroup");
    comboGroup.label = "🔥 Special Combos";

    combosList.forEach(c => {
      const title = c.title;
      const price = c.offerPrice || c.price;
      const opt = document.createElement("option");
      opt.value = `[COMBO] ${title}`;
      opt.textContent = `${title} (₹${price})`;
      comboGroup.appendChild(opt);
    });

    fragment.appendChild(comboGroup);
  }

  if (servicesList.length > 0) {
    const serviceGroup = document.createElement("optgroup");
    serviceGroup.label = "✂️ Individual Services";
    servicesList.forEach(s => {
      const title = s.service;
      const price = s.offerPrice || s.price;
      const opt = document.createElement("option");
      opt.value = title;
      opt.textContent = `${title} (₹${price})`;
      serviceGroup.appendChild(opt);
    });
    fragment.appendChild(serviceGroup);
  }

  select.innerHTML = "";
  select.appendChild(fragment);

  if (currentSelection) {
    select.value = currentSelection;
  }
}

function handleServiceChange() {
  const dateInput = document.getElementById("date");
  if (!dateInput) return;

  const todayStr = formatYYYYMMDD(new Date());
  dateInput.min = todayStr;
  dateInput.removeAttribute("max");
}

function selectServiceForBooking(serviceName) {
  clearBookingMessage();
  const select = document.getElementById("service");
  if (select) {
    let optionExists = Array.from(select.options).some(opt => opt.value === serviceName);

    if (!optionExists) {
      const opt = document.createElement("option");
      opt.value = serviceName;
      opt.textContent = serviceName.replace("[COMBO] ", "");
      select.appendChild(opt);
    }

    select.value = serviceName;
    handleServiceChange();

    const bookingContainer = document.getElementById("book") || document.getElementById("bookingForm");
    bookingContainer?.scrollIntoView({ behavior: "smooth" });
    
    loadSlots();
  }
}

/* Slot Loading & Validity Verification */
async function loadSlots() {
  const service = document.getElementById("service")?.value;
  const barber = document.getElementById("designer")?.value;
  const dateStr = document.getElementById("date")?.value;
  const slotGrid = document.getElementById("slotGrid");
  const hiddenTimeInput = document.getElementById("time");

  if (hiddenTimeInput) hiddenTimeInput.value = "";

  if (!service || !barber || !dateStr) {
    if (slotGrid) slotGrid.innerHTML = `<span class="slot-info">Select service, date and barber first.</span>`;
    return;
  }

  const now = new Date();
  const selectedDate = parseSheetDate(dateStr);
  const todayReset = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (selectedDate && selectedDate < todayReset) {
    if (slotGrid) {
      slotGrid.innerHTML = `<span class="slot-info" style="color: #ef4444; font-weight: 600;">⚠️ Selected date is in the past. Please choose today or a future date.</span>`;
    }
    return;
  }

  if (service.startsWith("[COMBO]")) {
    const cleanTitle = service.replace("[COMBO] ", "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
    
    const combo = combosList.find(c => {
      const sheetTitle = String(c.title || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
      return sheetTitle === cleanTitle;
    });

    if (combo) {
      const vFrom = combo.validFrom;
      const vTill = combo.validTill;

      if (vFrom && vTill) {
        const fromDate = parseSheetDate(vFrom);
        const tillDate = parseSheetDate(vTill);

        if (fromDate && tillDate && selectedDate) {
          if (selectedDate < fromDate || selectedDate > tillDate) {
            if (slotGrid) {
              slotGrid.innerHTML = `<span class="slot-info" style="color: #ef4444; font-weight: 600;">⚠️ This special combo offer is valid only from <b>${vFrom}</b> to <b>${vTill}</b>. Please select a valid date within this offer period.</span>`;
            }
            return;
          }
        }
      }
    }
  }

  if (slotGrid) slotGrid.innerHTML = `<span class="slot-info">Loading available slots...</span>`;

  try {
    const url = `${SCRIPT_URL}?action=getSlots&service=${encodeURIComponent(service)}&barber=${encodeURIComponent(barber)}&date=${encodeURIComponent(dateStr)}`;
    const res = await fetchJSONP(url, "getSlotsCB");

    if (res.isOff) {
      if (slotGrid) slotGrid.innerHTML = `<span class="slot-info">${res.message}</span>`;
      return;
    }

    if (res.success && res.slots.length > 0) {
      const fragment = document.createDocumentFragment();
      const isToday = selectedDate && selectedDate.getTime() === todayReset.getTime();
      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      let availableSlotsCount = 0;

      res.slots.forEach(slot => {
        let isPastTime = false;

        if (isToday) {
          const slotMinutes = parseTimeToMinutes(slot.startTime);
          if (slotMinutes <= currentMinutes) {
            isPastTime = true;
          }
        }

        const isDisabled = slot.isBooked || isPastTime;

        if (!isDisabled) {
          availableSlotsCount++;
        }

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `slot-btn ${isDisabled ? "disabled" : ""}`;
        btn.textContent = slot.startTime;
        btn.disabled = isDisabled;

        if (!isDisabled) {
          btn.onclick = () => {
            clearBookingMessage(); // Clears booking success message on selecting a new time slot
            document.querySelectorAll(".slot-btn").forEach(b => b.classList.remove("selected"));
            btn.classList.add("selected");
            if (hiddenTimeInput) hiddenTimeInput.value = slot.startTime;
          };
        }
        fragment.appendChild(btn);
      });

      if (slotGrid) {
        slotGrid.innerHTML = "";
        if (availableSlotsCount === 0) {
          slotGrid.innerHTML = `<span class="slot-info">No remaining slots available for today.</span>`;
        } else {
          slotGrid.appendChild(fragment);
        }
      }

    } else {
      if (slotGrid) slotGrid.innerHTML = `<span class="slot-info">No available slots for this date.</span>`;
    }
  } catch (e) {
    if (slotGrid) slotGrid.innerHTML = `<span class="slot-info">Error loading slots. Please try again.</span>`;
  }
}

/* Handle Appointment Submission */
async function handleBookingSubmit(e) {
  e.preventDefault();

  const name = document.getElementById("name")?.value.trim();
  const phone = document.getElementById("phone")?.value.trim();
  const service = document.getElementById("service")?.value;
  const date = document.getElementById("date")?.value;
  const barber = document.getElementById("designer")?.value;
  const startTime = document.getElementById("time")?.value;
  const notes = document.getElementById("notes")?.value.trim();
  const msg = document.getElementById("bookingMessage");

  if (!startTime) {
    alert("Please tap to select an available start time slot!");
    return;
  }

  if (msg) {
    msg.textContent = "Booking your appointment...";
    msg.style.color = "#eab308";
  }

  const params = new URLSearchParams({
    action: "createAppointment",
    customerName: name,
    mobile: phone,
    service: service,
    barber: barber,
    date: date,
    startTime: startTime,
    notes: notes,
    bookingType: "ONLINE",
    createdBy: "CUSTOMER"
  });

  try {
    const res = await fetchJSONP(`${SCRIPT_URL}?${params.toString()}`, "createAptCB");
    
    if (res.success) {
      if (msg) {
        msg.style.color = "inherit";
        msg.innerHTML = `
          <div class="confirmation-card" style="padding: 16px; background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; margin-top: 15px;">
            <h3 style="color: #166534; margin-top: 0;">🎉 Appointment Booked Successfully!</h3>
            <div class="confirmation-details" style="color: #15803d; line-height: 1.6;">
              <p><strong>Name:</strong> ${name}</p>
              <p><strong>Mobile:</strong> ${phone}</p>
              <p><strong>Barber:</strong> ${barber}</p>
              <p><strong>Service:</strong> ${service}</p>
              <p><strong>Date & Time:</strong> ${date} at ${startTime}</p>
            </div>
          </div>
        `;
      }

      document.getElementById("bookingForm")?.reset();
      
      const dateInput = document.getElementById("date");
      if (dateInput) {
        dateInput.value = formatYYYYMMDD(new Date());
      }

      loadSlots();

    } else {
      if (msg) {
        msg.textContent = res.message || "Failed to book appointment.";
        msg.style.color = "#ef4444";
      }
    }
  } catch (err) {
    if (msg) {
      msg.textContent = "Server connection error. Please try again.";
      msg.style.color = "#ef4444";
    }
  }
}