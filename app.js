import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
    getDatabase,
    ref,
    push,
    set,
    update,
    remove,
    onValue,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

// =====================================================================
// 1. הגדרות לוגואים ותמונות מערכת
// =====================================================================
const BRANDING_CONFIG = {
    mainEmblemUrl: "",
    headerRightLogo: "",
    headerLeftLogo: ""
};

// =====================================================================
// 2. מערך המשתמשים המורשים במערכת (שם משתמש ייחודי לכל משתמש)
// =====================================================================
const USERS = [
    { id: "u17", username: "ליהדרייאר", password: "דרייארליה", displayName: "קה''דית", avatar: "" },
    { id: "u18", username: "דודשראל", password: "שראלדוד", displayName: "מג''ד", avatar: "" },
    { id: "u19", username: "יונתןקליין", password: "קלייןיונתן", displayName: "ק. אג''ם", avatar: "" },
    { id: "u20", username: "עמיתסדורי", password: "סדוריעמית", displayName: "קמ''ן", avatar: "" },
    { id: "u21", username: "עדיענבה", password: "ענבהעדי", displayName: "מפ''ם", avatar: "" },
    { id: "u22", username: "יוניכהן", password: "כהןיוני", displayName: "סמפ''ם", avatar: "" },
    { id: "u23", username: "עידוחלילוב", password: "חלילובעידו", displayName: "סמג''ד", avatar: "" },
    { id: "u24", username: "אוראלבאבד", password: "באבדאוראל", displayName: "מ''פ כפיר", avatar: "" },
    { id: "u25", username: "נאוראוחנה", password: "אוחנהנאור", displayName: "מ''פ צנחנים", avatar: "" },
    { id: "u26", username: "אריהטלר", password: "טלראריה", displayName: "מ''פ ציון", avatar: "" },
    { id: "u27", username: "ליאורכפיר", password: "כפירליאור", displayName: "סקשר''ג", avatar: "" },
    { id: "u28", username: "ירדןכהן", password: "כהןירדן", displayName: "קרפ''ג", avatar: "" },
    { id: "u29", username: "נועהבןחמו", password: "בןחמונועה", displayName: "ק. חינוך", avatar: "" },
    { id: "u30", username: "יהונתןאבוקרט", password: "אבוקרטיהונתן", displayName: "קמש''ג", avatar: "" },
    { id: "u31", username: "אורוקנין", password: "וקניןאור", displayName: "מפל''ג טנ''א", avatar: "" },
    { id: "u32", username: "צחאלמקייס", password: "אלמקייסצח", displayName: "קל''ג", avatar: "" },
    { id: "u33", username: "זוהראוחיון", password: "אוחיוןזוהר", displayName: "רס''ר", avatar: "" }
];

// הגדרת המנהלים מתוך מערך USERS
const ADMIN_USER_IDS = ["u17", "u18"];
const ALLOWED_USER_IDS = new Set(USERS.map(u => u.id));

function isAdminUser(user) {
    return Boolean(user && ADMIN_USER_IDS.includes(user.id));
}

// =====================================================================
// 3. חיבור ל-Firebase Realtime Database
// =====================================================================
const firebaseConfig = {
    apiKey: "AIzaSyCF12mpYLiGgRWerX2RCUZftdh09uiQrmQ",
    authDomain: "bomgdudim.firebaseapp.com",
    databaseURL: "https://bomgdudim-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "bomgdudim",
    storageBucket: "bomgdudim.firebasestorage.app",
    messagingSenderId: "458194947873",
    appId: "1:458194947873:web:5d6644d16173c7ffa37860"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const tasksRef = ref(db, "unit_tasks");

let currentUser = null;
let allTasks = [];
let activeTab = "mine";
let currentSort = "deadline";
let selectedAssigneeFilter = "all";
let ganttViewMode = "weekly";
let ganttPeriodOffset = 0;
let selectedMonthDayKey = null;
let ganttAssigneeFilter = "all";
let ganttShowCompleted = true;
let selectedModalAssigneeIds = [];
let editingTaskId = null;
let pendingDeleteTask = null;
let toastTimeoutId = null;

document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    applyBrandingLogos();
    populateAssigneeFilters();
    renderAssigneeChecklist("");
    restoreSessionIfExists();
    bindPdfExportEvents();
});

// ================= עזר למשתתפים מרובים =================
function getTaskAssigneeIds(task) {
    if (!task) return [];
    const list = Array.isArray(task.assigneeIds) && task.assigneeIds.length > 0
        ? task.assigneeIds
        : (task.assigneeId ? [task.assigneeId] : []);
    return [...new Set(list.filter(id => ALLOWED_USER_IDS.has(id)))];
}

function getTaskAssigneeNames(task) {
    const ids = getTaskAssigneeIds(task);
    if (ids.length > 0) {
        return ids.map(id => USERS.find(u => u.id === id)?.displayName || id);
    }
    if (Array.isArray(task.assigneeNames) && task.assigneeNames.length > 0) {
        return task.assigneeNames;
    }
    return task.assigneeName ? [task.assigneeName] : ["לא משויך"];
}

// ================= Dark / Light Mode =================
function initTheme() {
    const savedTheme = localStorage.getItem("app_theme");
    if (savedTheme === "dark") {
        document.body.classList.add("dark-mode");
    }
    updateThemeIcon();
}

function updateThemeIcon() {
    const isDark = document.body.classList.contains("dark-mode");
    const iconEl = document.getElementById("themeIcon");
    if (!iconEl) return;

    if (isDark) {
        iconEl.innerHTML = `
            <circle cx="12" cy="12" r="5"></circle>
            <line x1="12" y1="1" x2="12" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="23"></line>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
            <line x1="1" y1="12" x2="3" y2="12"></line>
            <line x1="21" y1="12" x2="23" y2="12"></line>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
        `;
    } else {
        iconEl.innerHTML = `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`;
    }
}

document.getElementById("themeToggleBtn").addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");
    const mode = document.body.classList.contains("dark-mode") ? "dark" : "light";
    localStorage.setItem("app_theme", mode);
    updateThemeIcon();
});

// ================= לוגואים ומשתמשים =================
function applyBrandingLogos() {
    if (BRANDING_CONFIG.mainEmblemUrl) {
        const img = document.getElementById("mainEmblemImg");
        if (img) {
            img.src = BRANDING_CONFIG.mainEmblemUrl;
            img.classList.remove("hidden");
        }
        document.getElementById("emblemPlaceholder")?.classList.add("hidden");
    }
    if (BRANDING_CONFIG.headerRightLogo) {
        const img = document.getElementById("headerLogoRight");
        if (img) {
            img.src = BRANDING_CONFIG.headerRightLogo;
            img.classList.remove("hidden");
        }
        document.getElementById("fallbackRight")?.classList.add("hidden");
    }
    if (BRANDING_CONFIG.headerLeftLogo) {
        const img = document.getElementById("headerLogoLeft");
        if (img) {
            img.src = BRANDING_CONFIG.headerLeftLogo;
            img.classList.remove("hidden");
        }
        document.getElementById("fallbackLeft")?.classList.add("hidden");
    }
}

function populateAssigneeFilters() {
    const adminFilter = document.getElementById("adminAssigneeFilter");
    const ganttFilter = document.getElementById("ganttUserFilter");

    if (adminFilter) adminFilter.innerHTML = `<option value="all">כל הצוות</option>`;
    if (ganttFilter) ganttFilter.innerHTML = `<option value="all">כל החיילים</option>`;

    const sortedUsers = [...USERS].sort((a, b) => a.displayName.localeCompare(b.displayName, "he"));

    sortedUsers.forEach(u => {
        if (adminFilter) {
            const opt2 = document.createElement("option");
            opt2.value = u.id;
            opt2.textContent = u.displayName;
            adminFilter.appendChild(opt2);
        }

        if (ganttFilter) {
            const opt3 = document.createElement("option");
            opt3.value = u.id;
            opt3.textContent = u.displayName;
            ganttFilter.appendChild(opt3);
        }
    });
}

function renderAssigneeChecklist(searchQuery = "") {
    const checklistEl = document.getElementById("taskAssigneesChecklist");
    if (!checklistEl) return;

    const q = searchQuery.trim().toLowerCase();
    const sortedUsers = [...USERS]
        .sort((a, b) => a.displayName.localeCompare(b.displayName, "he"))
        .filter(u => !q || u.displayName.toLowerCase().includes(q));

    checklistEl.innerHTML = sortedUsers.map(u => {
        const checked = selectedModalAssigneeIds.includes(u.id);
        return `
            <label class="assignee-checkbox-item ${checked ? "is-checked" : ""}">
                <input type="checkbox" value="${escapeHTML(u.id)}" ${checked ? "checked" : ""}>
                <span>${escapeHTML(u.displayName)}</span>
            </label>
        `;
    }).join("");

    checklistEl.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        cb.addEventListener("change", () => {
            const uid = cb.value;
            if (cb.checked) {
                if (!selectedModalAssigneeIds.includes(uid)) {
                    selectedModalAssigneeIds.push(uid);
                }
            } else {
                selectedModalAssigneeIds = selectedModalAssigneeIds.filter(id => id !== uid);
            }
            cb.closest(".assignee-checkbox-item")?.classList.toggle("is-checked", cb.checked);
            renderSelectedAssigneesChips();
        });
    });

    renderSelectedAssigneesChips();
}

function renderSelectedAssigneesChips() {
    const previewEl = document.getElementById("selectedAssigneesPreview");
    if (!previewEl) return;

    if (selectedModalAssigneeIds.length === 0) {
        previewEl.innerHTML = `<span class="no-assignees-hint">לא נבחרו משתתפים</span>`;
        return;
    }

    previewEl.innerHTML = selectedModalAssigneeIds.map(id => {
        const name = USERS.find(u => u.id === id)?.displayName || id;
        return `
            <span class="selected-assignee-chip">
                ${escapeHTML(name)}
                <button type="button" class="remove-chip-btn" data-remove-id="${escapeHTML(id)}" aria-label="הסר ${escapeHTML(name)}">×</button>
            </span>
        `;
    }).join("");

    previewEl.querySelectorAll(".remove-chip-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const targetId = btn.dataset.removeId;
            selectedModalAssigneeIds = selectedModalAssigneeIds.filter(id => id !== targetId);
            const searchVal = document.getElementById("assigneeSearchInput")?.value || "";
            renderAssigneeChecklist(searchVal);
        });
    });
}

document.getElementById("assigneeSearchInput")?.addEventListener("input", (e) => {
    renderAssigneeChecklist(e.target.value);
});

document.getElementById("clearAssigneesBtn")?.addEventListener("click", () => {
    selectedModalAssigneeIds = [];
    const searchVal = document.getElementById("assigneeSearchInput")?.value || "";
    renderAssigneeChecklist(searchVal);
});

// ================= התחברות =================
document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const userVal = document.getElementById("usernameInput").value.trim().toLowerCase();
    const passVal = document.getElementById("passwordInput").value.trim();
    const errorEl = document.getElementById("loginError");

    const foundUser = USERS.find(u => u.username.toLowerCase() === userVal && u.password === passVal);

    if (foundUser) {
        errorEl.classList.add("hidden");
        loginUser(foundUser);
    } else {
        errorEl.classList.remove("hidden");
    }
});

function loginUser(user) {
    currentUser = user;
    localStorage.setItem("logged_user_id", user.id);

    document.getElementById("loginScreen").classList.add("hidden");
    document.getElementById("dashboardScreen").classList.remove("hidden");
    document.getElementById("logoutBtn").classList.remove("hidden");

    const adminTabBtn = document.getElementById("adminOverviewTabBtn");
    const adminFilterGroup = document.getElementById("adminAssigneeFilterGroup");
    const ganttUserFilter = document.getElementById("ganttUserFilter");

    if (isAdminUser(user)) {
        adminTabBtn?.classList.remove("hidden");
        adminFilterGroup?.classList.remove("hidden");
        ganttUserFilter?.classList.remove("hidden");
        setActiveTab("admin");
    } else {
        adminTabBtn?.classList.add("hidden");
        adminFilterGroup?.classList.add("hidden");
        ganttUserFilter?.classList.add("hidden");
        setActiveTab("mine");
    }

    const hour = new Date().getHours();
    let timeGreeting = "בוקר טוב";
    if (hour >= 12 && hour < 17) timeGreeting = "צהריים טובים";
    else if (hour >= 17 && hour < 21) timeGreeting = "ערב טוב";
    else if (hour >= 21 || hour < 5) timeGreeting = "לילה טוב";

    const roleBadge = isAdminUser(user) ? " (מנהל/ת)" : "";
    document.getElementById("greetingTitle").textContent = `${timeGreeting}, ${user.displayName}${roleBadge}`;
    renderUserAvatar();
    initRealtimeTasks();
}

function restoreSessionIfExists() {
    const savedId = localStorage.getItem("logged_user_id");
    if (savedId) {
        const user = USERS.find(u => u.id === savedId);
        if (user) loginUser(user);
    }
}

document.getElementById("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("logged_user_id");
    currentUser = null;
    allTasks = [];
    selectedAssigneeFilter = "all";
    ganttAssigneeFilter = "all";
    ganttPeriodOffset = 0;
    document.getElementById("dashboardScreen").classList.add("hidden");
    document.getElementById("logoutBtn").classList.add("hidden");
    document.getElementById("loginScreen").classList.remove("hidden");
    document.getElementById("passwordInput").value = "";
});

// תמונת פרופיל אישית
document.getElementById("avatarUploadTrigger").addEventListener("click", () => {
    document.getElementById("avatarFileInput").click();
});

document.getElementById("avatarFileInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file || !currentUser) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        localStorage.setItem(`avatar_${currentUser.id}`, event.target.result);
        renderUserAvatar();
    };
    reader.readAsDataURL(file);
});

function renderUserAvatar() {
    const savedAvatar = localStorage.getItem(`avatar_${currentUser.id}`) || currentUser.avatar;
    const imgEl = document.getElementById("userAvatarImg");
    const initialEl = document.getElementById("userAvatarInitial");

    if (savedAvatar) {
        imgEl.src = savedAvatar;
        imgEl.classList.remove("hidden");
        initialEl.classList.add("hidden");
    } else {
        imgEl.classList.add("hidden");
        initialEl.classList.remove("hidden");
        initialEl.textContent = currentUser.displayName.charAt(0);
    }
}

// ================= סינון משימות של המשתמשים במערך =================
function isTaskBelongingToSystemUsers(task) {
    if (!task || typeof task !== "object") return false;
    if (typeof task.description !== "string" || !task.description.trim()) return false;

    const assigneeIds = getTaskAssigneeIds(task);
    if (assigneeIds.length === 0) return false;

    if (task.createdBy && !ALLOWED_USER_IDS.has(task.createdBy)) {
        return false;
    }

    return true;
}

// ================= Firebase Realtime Database ומשימות =================
function initRealtimeTasks() {
    onValue(tasksRef, (snapshot) => {
        const data = snapshot.val();
        if (!data || typeof data !== "object") {
            allTasks = [];
        } else {
            allTasks = Object.entries(data)
                .map(([id, task]) => ({
                    id,
                    ...task,
                    archived: task.isOngoing ? false : Boolean(task.archived)
                }))
                .filter(isTaskBelongingToSystemUsers);

            allTasks.sort((a, b) => {
                const timeA = typeof a.createdAt === "number" ? a.createdAt : 0;
                const timeB = typeof b.createdAt === "number" ? b.createdAt : 0;
                return timeB - timeA;
            });
        }
        renderCurrentView();
    }, (err) => {
        console.error("שגיאה בקריאת משימות מ-Realtime Database:", err);
    });
}

function setActiveTab(tabName) {
    if (tabName === "admin" && !isAdminUser(currentUser)) {
        tabName = "mine";
    }
    activeTab = tabName;

    document.querySelectorAll(".tab-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === tabName);
    });

    const listControls = document.getElementById("listControlsBar");
    const tasksContainer = document.getElementById("tasksContainer");
    const ganttContainer = document.getElementById("ganttContainer");
    const adminContainer = document.getElementById("adminDashboardContainer");

    listControls.classList.add("hidden");
    tasksContainer.classList.add("hidden");
    ganttContainer.classList.add("hidden");
    adminContainer.classList.add("hidden");

    if (tabName === "gantt") {
        ganttContainer.classList.remove("hidden");
    } else if (tabName === "admin") {
        adminContainer.classList.remove("hidden");
    } else {
        listControls.classList.remove("hidden");
        tasksContainer.classList.remove("hidden");
    }

    renderCurrentView();
}

document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => setActiveTab(btn.dataset.tab));
});

document.getElementById("sortSelect")?.addEventListener("change", (e) => {
    currentSort = e.target.value;
    renderTasksFeed();
});

document.getElementById("adminAssigneeFilter")?.addEventListener("change", (e) => {
    selectedAssigneeFilter = e.target.value;
    renderTasksFeed();
});

// ================= מאזיני גאנט שבועי / חודשי =================
document.getElementById("viewModeWeeklyBtn")?.addEventListener("click", () => {
    ganttViewMode = "weekly";
    ganttPeriodOffset = 0;
    selectedMonthDayKey = null;
    updateGanttModeButtons();
    renderGanttChart();
});

document.getElementById("viewModeMonthlyBtn")?.addEventListener("click", () => {
    ganttViewMode = "monthly";
    ganttPeriodOffset = 0;
    selectedMonthDayKey = null;
    updateGanttModeButtons();
    renderGanttChart();
});

function updateGanttModeButtons() {
    document.getElementById("viewModeWeeklyBtn")?.classList.toggle("active", ganttViewMode === "weekly");
    document.getElementById("viewModeMonthlyBtn")?.classList.toggle("active", ganttViewMode === "monthly");
}

document.getElementById("ganttPrevWeekBtn")?.addEventListener("click", () => {
    ganttPeriodOffset -= 1;
    selectedMonthDayKey = null;
    renderGanttChart();
});
document.getElementById("ganttNextWeekBtn")?.addEventListener("click", () => {
    ganttPeriodOffset += 1;
    selectedMonthDayKey = null;
    renderGanttChart();
});
document.getElementById("ganttTodayBtn")?.addEventListener("click", () => {
    ganttPeriodOffset = 0;
    selectedMonthDayKey = null;
    renderGanttChart();
});
document.getElementById("ganttUserFilter")?.addEventListener("change", (e) => {
    ganttAssigneeFilter = e.target.value;
    renderGanttChart();
});
document.getElementById("ganttShowCompletedToggle")?.addEventListener("change", (e) => {
    ganttShowCompleted = e.target.checked;
    renderGanttChart();
});

function renderCurrentView() {
    if (!currentUser) return;
    if (activeTab === "gantt") {
        renderGanttChart();
    } else if (activeTab === "admin" && isAdminUser(currentUser)) {
        renderAdminDashboard();
    } else {
        renderTasksFeed();
    }
}

// ================= הרשאות ובדיקות זמנים =================
function getSortedTasks(list) {
    const copy = [...list];

    if (currentSort === "assignee") {
        return copy.sort((a, b) => {
            const nameA = getTaskAssigneeNames(a).join(", ");
            const nameB = getTaskAssigneeNames(b).join(", ");
            return nameA.localeCompare(nameB, "he");
        });
    }

    if (currentSort === "newest") {
        return copy;
    }

    return copy.sort((a, b) => {
        const timeA = (!a.isOngoing && a.deadline) ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
        const timeB = (!b.isOngoing && b.deadline) ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
        const safeA = Number.isNaN(timeA) ? Number.POSITIVE_INFINITY : timeA;
        const safeB = Number.isNaN(timeB) ? Number.POSITIVE_INFINITY : timeB;
        return safeA - safeB;
    });
}

function isTaskOverdue(task, isArchived) {
    if (!task || task.isOngoing || !task.deadline || isArchived) return false;
    const targetTime = new Date(task.deadline).getTime();
    if (Number.isNaN(targetTime)) return false;
    return targetTime < Date.now();
}

function isTaskDueSoon(task, isArchived) {
    if (!task || task.isOngoing || !task.deadline || isArchived) return false;
    const targetTime = new Date(task.deadline).getTime();
    if (Number.isNaN(targetTime)) return false;
    const diff = targetTime - Date.now();
    return diff >= 0 && diff <= 24 * 60 * 60 * 1000;
}

function isTaskCreator(task) {
    if (!currentUser || !task) return false;
    if (task.createdBy && task.createdBy === currentUser.id) return true;
    if (task.createdByName && task.createdByName === currentUser.displayName) return true;
    return false;
}

function isTaskAssignee(task, userId = null) {
    const uid = userId || currentUser?.id;
    if (!uid || !task) return false;
    return getTaskAssigneeIds(task).includes(uid);
}

function canCurrentUserArchiveTask(task) {
    if (!currentUser || !task || task.isOngoing) return false;
    if (isAdminUser(currentUser)) return true;
    return isTaskCreator(task) || isTaskAssignee(task);
}

function canCurrentUserManageTask(task) {
    if (!currentUser || !task) return false;
    if (isAdminUser(currentUser)) return true;
    return isTaskCreator(task);
}

function canCurrentUserViewTask(task) {
    if (!currentUser || !task) return false;
    if (!isTaskBelongingToSystemUsers(task)) return false;
    if (isAdminUser(currentUser)) return true;
    return isTaskAssignee(task) || isTaskCreator(task);
}

function getCreatorLabel(task) {
    if (task.createdBy) {
        const found = USERS.find(u => u.id === task.createdBy);
        if (found) return found.displayName;
    }
    if (task.createdByName) return task.createdByName;
    return "לא צוין";
}

// ================= תצוגה 1: רשימת משימות =================
function renderTasksFeed() {
    if (!currentUser) return;
    const container = document.getElementById("tasksContainer");
    container.innerHTML = "";

    const visiblePool = allTasks.filter(canCurrentUserViewTask);

    const filtered = visiblePool.filter(task => {
        if (isAdminUser(currentUser) && selectedAssigneeFilter !== "all" && activeTab !== "mine") {
            if (!isTaskAssignee(task, selectedAssigneeFilter)) return false;
        }
        if (activeTab === "archive") return !task.isOngoing && task.archived === true;
        if (activeTab === "mine") return !task.archived && isTaskAssignee(task);
        return !task.archived;
    });

    const sorted = getSortedTasks(filtered);

    if (sorted.length === 0) {
        const emptyMessages = {
            mine: "אין לך משימות פתוחות כרגע.",
            active: isAdminUser(currentUser) ? "אין משימות שוטפות התואמות לסינון." : "אין לך משימות שוטפות או משימות שיצרת.",
            archive: "ארכיון המשימות ריק."
        };
        container.innerHTML = `<div class="empty-state">${emptyMessages[activeTab] || "אין משימות להצגה."}</div>`;
        return;
    }

    sorted.forEach(task => {
        const isOngoing = Boolean(task.isOngoing);
        const assigneeNames = getTaskAssigneeNames(task);
        const primaryAssignee = assigneeNames[0] || "";
        const formattedDate = isOngoing ? "" : formatDeadline(task.deadline);
        const overdue = isTaskOverdue(task, task.archived);
        const creatorName = getCreatorLabel(task);
        const canArchive = canCurrentUserArchiveTask(task);
        const canManage = canCurrentUserManageTask(task);

        const card = document.createElement("article");
        card.className = `task-card-outer ${overdue ? "overdue" : ""} ${task.archived ? "is-archived" : ""}`;

        card.innerHTML = `
            <div class="task-card-header">
                <div class="assignee-chip">
                    <span class="assignee-dot">${escapeHTML(primaryAssignee.charAt(0))}</span>
                    <span>${escapeHTML(assigneeNames.join(" • "))}</span>
                </div>
                ${isOngoing
                    ? `<span class="deadline-tag ongoing-tag">משימה שוטפת</span>`
                    : (formattedDate ? `<span class="deadline-tag">${overdue ? "עבר התג\"ב: " : 'תג"ב: '}${escapeHTML(formattedDate)}</span>` : "")
                }
            </div>

            <div class="task-card-inner">
                <h4 class="task-title-text">${task.archived ? " " : ""}${escapeHTML(task.description)}</h4>
                ${task.notes ? `<p class="task-notes-text">${escapeHTML(task.notes)}</p>` : ""}
                <span class="task-creator-indicator">נוצר על ידי: ${escapeHTML(creatorName)}</span>

                <div class="task-card-actions">
                    ${canArchive && !task.archived && !isOngoing
                        ? `<button class="action-pill-btn complete-btn" type="button">המשימה בוצעה</button>`
                        : ""
                    }
                    ${canArchive && task.archived && !isOngoing
                        ? `<button class="action-pill-btn secondary restore-btn" type="button">החזר לשוטפות</button>`
                        : ""
                    }
                    <div class="actions-right-group">
                        ${canManage ? `<button class="action-pill-btn secondary edit-btn" type="button">עריכה</button>` : ""}
                        ${canManage ? `<button class="action-pill-btn secondary delete-danger delete-btn" type="button">מחיקה</button>` : ""}
                    </div>
                </div>
            </div>
        `;

        card.querySelector(".complete-btn")?.addEventListener("click", () => toggleArchiveTask(task, true));
        card.querySelector(".restore-btn")?.addEventListener("click", () => toggleArchiveTask(task, false));
        card.querySelector(".edit-btn")?.addEventListener("click", () => openEditModal(task));
        card.querySelector(".delete-btn")?.addEventListener("click", () => openDeleteConfirm(task));

        container.appendChild(card);
    });
}

// ================= תצוגה 2: גאנט ותצוגה שבועית / חודשית =================
function getStartOfWeekSunday(offsetWeeks = 0) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    start.setDate(start.getDate() - start.getDay() + (offsetWeeks * 7));
    start.setHours(0, 0, 0, 0);
    return start;
}

function getMonthBounds(offsetMonths = 0) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1, 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth() + offsetMonths + 1, 0, 23, 59, 59, 999);
    const monthNames = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
    const label = `${monthNames[start.getMonth()]} ${start.getFullYear()}`;
    return { start, end, label };
}

function toDayKey(dateObj) {
    return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;
}

function getTaskTargetDate(task) {
    if (!task.isOngoing && task.deadline) {
        const d = new Date(task.deadline);
        if (!Number.isNaN(d.getTime())) return d;
    }
    if (typeof task.createdAt === "number") {
        return new Date(task.createdAt);
    }
    return new Date();
}

function getFilteredGanttTasks() {
    let list = allTasks.filter(t => {
        if (!canCurrentUserViewTask(t)) return false;
        if (t.archived && !ganttShowCompleted) return false;
        return true;
    });

    if (isAdminUser(currentUser) && ganttAssigneeFilter !== "all") {
        list = list.filter(t => isTaskAssignee(t, ganttAssigneeFilter));
    }

    return list.sort((a, b) => {
        if (Boolean(a.archived) !== Boolean(b.archived)) {
            return a.archived ? 1 : -1;
        }
        const tA = (!a.isOngoing && a.deadline) ? new Date(a.deadline).getTime() : Infinity;
        const tB = (!b.isOngoing && b.deadline) ? new Date(b.deadline).getTime() : Infinity;
        return tA - tB;
    });
}

function getTaskStatusMeta(task) {
    if (task.archived) return { cls: "status-done", label: "בוצע" };
    if (task.isOngoing) return { cls: "status-normal", label: "שוטפת" };
    if (isTaskOverdue(task, false)) return { cls: "status-overdue", label: "חריגה" };
    if (isTaskDueSoon(task, false)) return { cls: "status-soon", label: "ב-24 ש׳" };
    return { cls: "status-normal", label: "בתהליך" };
}

function renderGanttChart() {
    const gridArea = document.getElementById("ganttGridArea");
    const rangeLabel = document.getElementById("ganttRangeLabel");
    if (!gridArea || !rangeLabel) return;

    const tasks = getFilteredGanttTasks();

    if (ganttViewMode === "monthly") {
        renderMonthlyCalendarView(gridArea, rangeLabel, tasks);
    } else {
        renderWeeklyAgendaGantt(gridArea, rangeLabel, tasks);
    }
}

function renderWeeklyAgendaGantt(gridArea, rangeLabel, tasks) {
    const weekStart = getStartOfWeekSunday(ganttPeriodOffset);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const hebrewDays = ["יום ראשון", "יום שני", "יום שלישי", "יום רביעי", "יום חמישי", "יום שישי", "שבת"];
    const todayKey = toDayKey(new Date());

    rangeLabel.textContent = `${weekStart.getDate()}.${weekStart.getMonth() + 1} - ${weekEnd.getDate()}.${weekEnd.getMonth() + 1}`;

    let html = `<div class="weekly-agenda-list">`;

    for (let i = 0; i < 7; i++) {
        const dayDate = new Date(weekStart);
        dayDate.setDate(weekStart.getDate() + i);
        const dayKey = toDayKey(dayDate);
        const isToday = dayKey === todayKey;

        const dayTasks = tasks.filter(task => {
            const target = getTaskTargetDate(task);
            return toDayKey(target) === dayKey;
        });

        html += `
            <div class="agenda-day-card ${isToday ? "is-today" : ""} ${dayTasks.length === 0 ? "is-empty" : ""}">
                <div class="agenda-day-header">
                    <div class="agenda-day-title">
                        <span class="agenda-day-name">${hebrewDays[i]}</span>
                        <span class="agenda-day-date">${dayDate.getDate()}/${dayDate.getMonth() + 1}</span>
                        ${isToday ? `<span class="today-pill">היום</span>` : ""}
                    </div>
                    <span class="agenda-day-count">${dayTasks.length} משימות</span>
                </div>

                ${dayTasks.length === 0
                    ? `<div class="agenda-empty-note">אין משימות ליום זה</div>`
                    : `<div class="agenda-day-tasks">
                        ${dayTasks.map(task => {
                            const status = getTaskStatusMeta(task);
                            const assignees = getTaskAssigneeNames(task).join(", ");
                            const timeLabel = task.isOngoing ? "משימה שוטפת" : formatDeadline(task.deadline);
                            return `
                                <div class="agenda-task-row ${status.cls}" data-task-id="${escapeHTML(task.id)}">
                                    <div class="agenda-task-top">
                                        <span class="agenda-task-name">${task.archived ? " " : ""}${escapeHTML(task.description)}</span>
                                        <span class="agenda-status-tag ${status.cls}">${escapeHTML(status.label)}</span>
                                    </div>
                                    <div class="agenda-task-meta">
                                        <span>משתתפים: ${escapeHTML(assignees)}</span>
                                        ${timeLabel ? `<span>${escapeHTML(timeLabel)}</span>` : ""}
                                    </div>
                                    <div class="agenda-progress-track">
                                        <div class="agenda-progress-fill ${status.cls}"></div>
                                    </div>
                                </div>
                            `;
                        }).join("")}
                    </div>`
                }
            </div>
        `;
    }

    html += `</div>`;
    gridArea.innerHTML = html;

    gridArea.querySelectorAll(".agenda-task-row").forEach(row => {
        row.addEventListener("click", () => {
            const task = allTasks.find(t => t.id === row.dataset.taskId);
            if (task && canCurrentUserManageTask(task)) openEditModal(task);
        });
    });
}

function renderMonthlyCalendarView(gridArea, rangeLabel, tasks) {
    const { start, end, label } = getMonthBounds(ganttPeriodOffset);
    rangeLabel.textContent = label;

    const hebrewShortDays = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
    const todayKey = toDayKey(new Date());

    const tasksByDay = {};
    tasks.forEach(task => {
        const target = getTaskTargetDate(task);
        if (target >= start && target <= end) {
            const k = toDayKey(target);
            if (!tasksByDay[k]) tasksByDay[k] = [];
            tasksByDay[k].push(task);
        }
    });

    if (!selectedMonthDayKey) {
        if (tasksByDay[todayKey]) {
            selectedMonthDayKey = todayKey;
        } else {
            const firstWithTask = Object.keys(tasksByDay).sort()[0];
            selectedMonthDayKey = firstWithTask || toDayKey(start);
        }
    }

    const firstWeekday = start.getDay();
    const daysInMonth = end.getDate();

    let cellsHtml = hebrewShortDays.map(d => `<div class="month-dow-cell">${d}</div>`).join("");

    for (let emptyIdx = 0; emptyIdx < firstWeekday; emptyIdx++) {
        cellsHtml += `<div class="month-day-cell is-outside"></div>`;
    }

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
        const cellDate = new Date(start.getFullYear(), start.getMonth(), dayNum);
        const key = toDayKey(cellDate);
        const dayList = tasksByDay[key] || [];
        const isToday = key === todayKey;
        const isSelected = key === selectedMonthDayKey;

        const dotsHtml = dayList.slice(0, 4).map(t => {
            const st = getTaskStatusMeta(t);
            return `<span class="month-dot ${st.cls}"></span>`;
        }).join("");

        cellsHtml += `
            <button type="button" class="month-day-cell ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""} ${dayList.length > 0 ? "has-tasks" : ""}" data-day-key="${key}">
                <span class="month-day-num">${dayNum}</span>
                <div class="month-dots">${dotsHtml}</div>
                ${dayList.length > 0 ? `<span class="month-count-badge">${dayList.length}</span>` : ""}
            </button>
        `;
    }

    const selectedTasks = tasksByDay[selectedMonthDayKey] || [];
    const selectedParts = selectedMonthDayKey.split("-");
    const selectedFormatted = `${selectedParts[2]}/${selectedParts[1]}/${selectedParts[0]}`;

    const selectedListHtml = selectedTasks.length === 0
        ? `<div class="month-selected-empty">אין משימות בתאריך ${escapeHTML(selectedFormatted)}.</div>`
        : selectedTasks.map(task => {
            const status = getTaskStatusMeta(task);
            const assignees = getTaskAssigneeNames(task).join(", ");
            const timeLabel = task.isOngoing ? "משימה שוטפת" : formatDeadline(task.deadline);
            return `
                <div class="agenda-task-row ${status.cls}" data-task-id="${escapeHTML(task.id)}">
                    <div class="agenda-task-top">
                        <span class="agenda-task-name">${escapeHTML(task.description)}</span>
                        <span class="agenda-status-tag ${status.cls}">${escapeHTML(status.label)}</span>
                    </div>
                    <div class="agenda-task-meta">
                        <span>משתתפים: ${escapeHTML(assignees)}</span>
                        ${timeLabel ? `<span>${escapeHTML(timeLabel)}</span>` : ""}
                    </div>
                </div>
            `;
        }).join("");

    gridArea.innerHTML = `
        <div class="month-calendar-grid">${cellsHtml}</div>
        <div class="month-selected-panel">
            <div class="month-selected-header">
                <span>משימות ליום ${escapeHTML(selectedFormatted)}</span>
                <span>${selectedTasks.length}</span>
            </div>
            <div class="agenda-day-tasks">${selectedListHtml}</div>
        </div>
    `;

    gridArea.querySelectorAll(".month-day-cell[data-day-key]").forEach(btn => {
        btn.addEventListener("click", () => {
            selectedMonthDayKey = btn.dataset.dayKey;
            renderGanttChart();
        });
    });

    gridArea.querySelectorAll(".agenda-task-row").forEach(row => {
        row.addEventListener("click", () => {
            const task = allTasks.find(t => t.id === row.dataset.taskId);
            if (task && canCurrentUserManageTask(task)) openEditModal(task);
        });
    });
}

// ================= תצוגה 3: דשבורד על למנהלים וגרפים =================
function buildDonutChartSvg(segments) {
    const total = segments.reduce((acc, s) => acc + s.value, 0);
    const radius = 40;
    const circumference = 2 * Math.PI * radius;

    if (total === 0) {
        return `<div class="chart-empty-state">אין נתונים להצגת גרף</div>`;
    }

    let offsetAcc = 0;
    const circles = segments
        .filter(s => s.value > 0)
        .map(s => {
            const pct = s.value / total;
            const dash = pct * circumference;
            const strokeDashoffset = -offsetAcc * circumference;
            offsetAcc += pct;
            return `
                <circle
                    cx="54" cy="54" r="${radius}"
                    fill="transparent"
                    stroke="${s.color}"
                    stroke-width="13"
                    stroke-dasharray="${dash} ${circumference}"
                    stroke-dashoffset="${strokeDashoffset}"
                    transform="rotate(-90 54 54)"
                />
            `;
        }).join("");

    const legendItems = segments.map(s => {
        const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
        return `
            <div class="donut-legend-row">
                <span class="donut-swatch" style="background:${s.color}"></span>
                <span class="donut-label">${escapeHTML(s.label)}</span>
                <strong>${s.value} (${pct}%)</strong>
            </div>
        `;
    }).join("");

    return `
        <div class="donut-chart-wrap">
            <div class="donut-svg-box">
                <svg width="108" height="108" viewBox="0 0 108 108">
                    <circle cx="54" cy="54" r="${radius}" fill="transparent" stroke="rgba(120,113,108,0.18)" stroke-width="13" />
                    ${circles}
                </svg>
                <div class="donut-center-text">
                    <strong>${total}</strong>
                    <span>סה"כ</span>
                </div>
            </div>
            <div class="donut-legend">${legendItems}</div>
        </div>
    `;
}

function renderAdminDashboard() {
    const container = document.getElementById("adminDashboardContainer");
    if (!container || !isAdminUser(currentUser)) return;

    const activeTasks = allTasks.filter(t => !t.archived);
    const ongoingTasks = activeTasks.filter(t => Boolean(t.isOngoing));
    const scheduledOpenTasks = activeTasks.filter(t => !t.isOngoing);
    const archivedTasks = allTasks.filter(t => !t.isOngoing && t.archived === true);
    const overdueTasks = scheduledOpenTasks.filter(t => isTaskOverdue(t, false));
    const dueSoonTasks = scheduledOpenTasks.filter(t => isTaskDueSoon(t, false));
    const normalOpenTasks = scheduledOpenTasks.filter(t => !isTaskOverdue(t, false) && !isTaskDueSoon(t, false));

    const totalTasks = allTasks.length;
    const completionRate = totalTasks > 0 ? Math.round((archivedTasks.length / totalTasks) * 100) : 0;

    const statusSegments = [
        { label: "שוטפות", value: ongoingTasks.length, color: "#8c6d62" },
        { label: "בתהליך (תג\"ב)", value: normalOpenTasks.length, color: "#524a6b" },
        { label: "ב-24 ש׳", value: dueSoonTasks.length, color: "#f0b850" },
        { label: "חריגת תג\"ב", value: overdueTasks.length, color: "#ed6565" },
        { label: "הושלמו", value: archivedTasks.length, color: "#58875d" }
    ];

    const memberStats = USERS.map(user => {
        const userActive = activeTasks.filter(t => isTaskAssignee(t, user.id));
        const userOngoing = userActive.filter(t => Boolean(t.isOngoing));
        const userOverdue = userActive.filter(t => isTaskOverdue(t, false));
        const userDone = archivedTasks.filter(t => isTaskAssignee(t, user.id));
        return {
            user,
            openCount: userActive.length,
            ongoingCount: userOngoing.length,
            overdueCount: userOverdue.length,
            doneCount: userDone.length
        };
    }).sort((a, b) => (b.overdueCount * 10 + b.openCount) - (a.overdueCount * 10 + a.openCount));

    const maxOpen = Math.max(1, ...memberStats.map(m => m.openCount));

    const urgentList = [...overdueTasks, ...dueSoonTasks].sort((a, b) => {
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    });

    container.innerHTML = `
        <div class="kpi-grid">
            <div class="kpi-card">
                <span class="kpi-value">${activeTasks.length}</span>
                <span class="kpi-label">משימות פתוחות בצוות</span>
            </div>
            <div class="kpi-card">
                <span class="kpi-value danger">${overdueTasks.length}</span>
                <span class="kpi-label">חריגות תג"ב לטיפול</span>
            </div>
            <div class="kpi-card">
                <span class="kpi-value warning">${dueSoonTasks.length}</span>
                <span class="kpi-label">תג"ב ב-24 שעות הקרובות</span>
            </div>
            <div class="kpi-card">
                <span class="kpi-value success">${completionRate}%</span>
                <span class="kpi-label">הושלמו (${archivedTasks.length}/${totalTasks})</span>
            </div>
        </div>

        <div class="admin-panel-card">
            <h3 class="admin-panel-title">
                <span>גרף התפלגות משימות</span>
            </h3>
            ${buildDonutChartSvg(statusSegments)}
        </div>

        <div class="admin-panel-card">
            <h3 class="admin-panel-title">
                <span>מוקד דחיפויות וחריגות (${urgentList.length})</span>
            </h3>
            ${urgentList.length === 0
                ? `<p style="font-size:0.82rem; opacity:0.85; margin:0;">אין כרגע משימות בחריגה או ב-24 השעות הקרובות.</p>`
                : urgentList.map(task => {
                    const isOver = isTaskOverdue(task, false);
                    const assigneeNames = getTaskAssigneeNames(task).join(", ");
                    return `
                        <div class="urgent-item ${isOver ? "" : "is-soon"}" data-urgent-id="${escapeHTML(task.id)}">
                            <div class="urgent-item-main">
                                <span class="urgent-item-title">${escapeHTML(task.description)}</span>
                                <span class="urgent-item-sub">משתתפים: ${escapeHTML(assigneeNames)} • תג"ב: ${escapeHTML(formatDeadline(task.deadline))}</span>
                            </div>
                            <span class="mini-badge ${isOver ? "overdue" : "open"}">${isOver ? "חריגה" : "דחוף"}</span>
                        </div>
                    `;
                }).join("")
            }
        </div>

        <div class="admin-panel-card">
            <h3 class="admin-panel-title">
                <span>עומס משימות לפי חייל/ת</span>
                <span style="font-size:0.72rem; font-weight:400; opacity:0.85;">לחיצה לסינון</span>
            </h3>
            <div class="workload-list">
                ${memberStats.map(stat => {
                    const regularOpen = Math.max(0, stat.openCount - stat.ongoingCount - stat.overdueCount);
                    const regularPct = Math.round((regularOpen / maxOpen) * 100);
                    const ongoingPct = Math.round((stat.ongoingCount / maxOpen) * 100);
                    const overduePct = Math.round((stat.overdueCount / maxOpen) * 100);

                    return `
                        <div class="workload-row" data-filter-user="${escapeHTML(stat.user.id)}">
                            <div class="workload-row-top">
                                <span>${escapeHTML(stat.user.displayName)}</span>
                                <div class="workload-badges">
                                    ${stat.overdueCount > 0 ? `<span class="mini-badge overdue">${stat.overdueCount} חורגות</span>` : ""}
                                    ${stat.ongoingCount > 0 ? `<span class="mini-badge ongoing">${stat.ongoingCount} שוטפות</span>` : ""}
                                    <span class="mini-badge open">${stat.openCount} פתוחות</span>
                                    <span class="mini-badge done">${stat.doneCount} הושלמו</span>
                                </div>
                            </div>
                            <div class="workload-bar-bg">
                                <div class="workload-bar-fill-overdue" style="width: ${overduePct}%"></div>
                                <div class="workload-bar-fill-ongoing" style="width: ${ongoingPct}%"></div>
                                <div class="workload-bar-fill-active" style="width: ${regularPct}%"></div>
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
        </div>
    `;

    container.querySelectorAll(".workload-row").forEach(row => {
        row.addEventListener("click", () => {
            const uid = row.dataset.filterUser;
            selectedAssigneeFilter = uid;
            const filterSelect = document.getElementById("adminAssigneeFilter");
            if (filterSelect) filterSelect.value = uid;
            setActiveTab("active");
        });
    });

    container.querySelectorAll(".urgent-item").forEach(item => {
        item.addEventListener("click", () => {
            const task = allTasks.find(t => t.id === item.dataset.urgentId);
            if (task) openEditModal(task);
        });
    });
}

// ================= ייצוא ל-PDF (שבועי / חודשי) =================
function bindPdfExportEvents() {
    document.getElementById("exportPdfBtn")?.addEventListener("click", () => {
        const period = document.getElementById("pdfPeriodSelect")?.value || "weekly";
        exportTasksToPdf(period);
    });

    document.getElementById("ganttExportPdfBtn")?.addEventListener("click", () => {
        const period = ganttViewMode === "monthly" ? "monthly" : "weekly";
        exportTasksToPdf(period, ganttPeriodOffset);
    });
}

function getPeriodRange(period = "weekly", offset = 0) {
    const now = new Date();
    if (period === "monthly") {
        const start = new Date(now.getFullYear(), now.getMonth() + offset, 1, 0, 0, 0, 0);
        const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0, 23, 59, 59, 999);
        const label = `חודש ${start.getMonth() + 1}/${start.getFullYear()}`;
        return { start, end, label };
    }

    const start = getStartOfWeekSunday(offset);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
    const label = `שבוע ${start.getDate()}.${start.getMonth() + 1} – ${end.getDate()}.${end.getMonth() + 1}`;
    return { start, end, label };
}

function isTaskInRange(task, start, end) {
    if (task.isOngoing) return true;
    const refTimeRaw = task.deadline || task.createdAt;
    if (!refTimeRaw) return true;
    const t = new Date(refTimeRaw).getTime();
    if (Number.isNaN(t)) return true;
    return t >= start.getTime() && t <= end.getTime();
}

function exportTasksToPdf(period = "weekly", offset = 0) {
    if (!currentUser) return;

    const { start, end, label } = getPeriodRange(period, offset);
    const periodTitle = period === "monthly" ? "דוח משימות חודשי" : "דוח משימות שבועי";

    const scopedTasks = allTasks
        .filter(canCurrentUserViewTask)
        .filter(t => {
            if (activeTab === "mine") return isTaskAssignee(t);
            if (isAdminUser(currentUser) && selectedAssigneeFilter !== "all") {
                return isTaskAssignee(t, selectedAssigneeFilter);
            }
            return true;
        })
        .filter(t => isTaskInRange(t, start, end))
        .sort((a, b) => {
            const tA = (!a.isOngoing && a.deadline) ? new Date(a.deadline).getTime() : Infinity;
            const tB = (!b.isOngoing && b.deadline) ? new Date(b.deadline).getTime() : Infinity;
            return tA - tB;
        });

    const rowsHtml = scopedTasks.length > 0
        ? scopedTasks.map(task => {
            const statusText = task.isOngoing
                ? "שוטפת (ללא תג\"ב)"
                : (task.archived ? "בוצע (ארכיון)" : (isTaskOverdue(task, false) ? "חריגת תג\"ב" : "בתהליך"));
            const assignees = getTaskAssigneeNames(task).join(", ");
            const dl = task.isOngoing ? "ללא תג\"ב (שוטפת)" : (formatDeadline(task.deadline) || "ללא תג\"ב");
            return `
                <tr class="${task.archived ? "done-row" : ""}">
                    <td>${escapeHTML(task.description)}</td>
                    <td>${escapeHTML(assignees)}</td>
                    <td>${escapeHTML(dl)}</td>
                    <td>${escapeHTML(statusText)}</td>
                    <td>${escapeHTML(task.notes || "-")}</td>
                </tr>
            `;
        }).join("")
        : `<tr><td colspan="5" style="text-align:center; padding:18px;">אין משימות בטווח ${escapeHTML(label)}.</td></tr>`;

    const printWin = window.open("", "_blank", "width=900,height=700");
    if (!printWin) {
        alert("יש לאפשר חלונות קופצים (Pop-ups) בדפדפן כדי להוריד PDF.");
        return;
    }

    printWin.document.write(`
        <!DOCTYPE html>
        <html lang="he" dir="rtl">
        <head>
            <meta charset="UTF-8">
            <title>${escapeHTML(periodTitle)} - ${escapeHTML(label)}</title>
            <style>
                body { font-family: 'Heebo', Arial, sans-serif; direction: rtl; padding: 24px; color: #241C0C; }
                h1 { margin: 0 0 6px; font-size: 22px; }
                .meta { color: #6E5D3B; font-size: 13px; margin-bottom: 18px; }
                table { width: 100%; border-collapse: collapse; font-size: 13px; }
                th, td { border: 1px solid #E5D9B8; padding: 8px 10px; text-align: right; vertical-align: top; }
                th { background: #FBF4DF; font-weight: 700; }
                tr.done-row td { background: #FCF9F0; color: #6E5D3B; text-decoration: line-through; }
                @media print { body { padding: 0; } }
            </style>
        </head>
        <body>
            <h1>${escapeHTML(periodTitle)} | בו"ם גדוד 450</h1>
            <div class="meta">טווח: <strong>${escapeHTML(label)}</strong> • הופק עבור: <strong>${escapeHTML(currentUser.displayName)}</strong> • סה"כ משימות: <strong>${scopedTasks.length}</strong></div>
            <table>
                <thead>
                    <tr>
                        <th>משימה</th>
                        <th>משתתפים</th>
                        <th>תג"ב</th>
                        <th>סטטוס</th>
                        <th>הערות</th>
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
            <script>
                window.onload = function() {
                    window.print();
                };
            <\/script>
        </body>
        </html>
    `);
    printWin.document.close();
}

// ================= פעולות CRUD מול Firebase =================
async function toggleArchiveTask(task, archiveState) {
    if (task.isOngoing && archiveState) {
        showSuccessPopup("משימה שוטפת נשארת פעילה ללא העברה לארכיון");
        return;
    }
    if (!canCurrentUserArchiveTask(task)) return;
    try {
        await update(ref(db, `unit_tasks/${task.id}`), {
            archived: archiveState,
            completedAt: archiveState ? serverTimestamp() : null
        });
        showSuccessPopup(archiveState ? "המשימה סומנה כבוצעה (מופיעה בגאנט וארכיון)" : "המשימה הוחזרה לשוטפות");
    } catch (e) {
        console.error("שגיאה בעדכון משימה:", e);
    }
}

const deleteConfirmOverlay = document.getElementById("deleteConfirmOverlay");

function openDeleteConfirm(task) {
    if (!canCurrentUserManageTask(task)) return;
    pendingDeleteTask = task;
    document.getElementById("deleteTargetName").textContent = task.description || "משימה";
    deleteConfirmOverlay.classList.remove("hidden");
}

function closeDeleteConfirm() {
    pendingDeleteTask = null;
    deleteConfirmOverlay.classList.add("hidden");
}

document.getElementById("cancelDeleteBtn")?.addEventListener("click", closeDeleteConfirm);

deleteConfirmOverlay?.addEventListener("click", (e) => {
    if (e.target === deleteConfirmOverlay) closeDeleteConfirm();
});

document.getElementById("confirmDeleteBtn")?.addEventListener("click", async () => {
    if (!pendingDeleteTask || !canCurrentUserManageTask(pendingDeleteTask)) return;
    const taskId = pendingDeleteTask.id;
    closeDeleteConfirm();

    try {
        await remove(ref(db, `unit_tasks/${taskId}`));
        showSuccessPopup("המשימה נמחקה");
    } catch (e) {
        console.error("שגיאה במחיקת משימה:", e);
    }
});

// ================= מודאל הוספה / עריכת משימה ופופ-אפ אישור =================
const modalOverlay = document.getElementById("taskModalOverlay");
const taskFormEl = document.getElementById("newTaskForm");
const ongoingToggleEl = document.getElementById("taskOngoingToggle");
const deadlineInputEl = document.getElementById("taskDeadlineInput");
const deadlineFieldEl = deadlineInputEl?.closest(".taupe-field");

function syncOngoingDeadlineState(isOngoing) {
    if (!deadlineInputEl || !deadlineFieldEl) return;
    if (isOngoing) {
        deadlineInputEl.value = "";
        deadlineInputEl.type = "text";
        deadlineInputEl.required = false;
        deadlineFieldEl.classList.add("is-hidden-by-ongoing");
    } else {
        deadlineInputEl.required = true;
        deadlineFieldEl.classList.remove("is-hidden-by-ongoing");
    }
}

ongoingToggleEl?.addEventListener("change", (e) => {
    syncOngoingDeadlineState(e.target.checked);
});

function openCreateModal() {
    editingTaskId = null;
    const titleEl = document.getElementById("modalTitle");
    const submitBtn = document.getElementById("submitTaskBtn");
    if (titleEl) titleEl.textContent = "הוספת משימה חדשה";
    if (submitBtn) submitBtn.textContent = "העלאת אירוע";

    taskFormEl.reset();
    if (ongoingToggleEl) ongoingToggleEl.checked = false;
    syncOngoingDeadlineState(false);

    deadlineInputEl.type = "text";
    selectedModalAssigneeIds = currentUser ? [currentUser.id] : [];
    const searchInput = document.getElementById("assigneeSearchInput");
    if (searchInput) searchInput.value = "";
    renderAssigneeChecklist("");
    modalOverlay.classList.remove("hidden");
}

function openEditModal(task) {
    if (!canCurrentUserManageTask(task)) return;

    editingTaskId = task.id;
    const titleEl = document.getElementById("modalTitle");
    const submitBtn = document.getElementById("submitTaskBtn");
    if (titleEl) titleEl.textContent = "עריכת משימה";
    if (submitBtn) submitBtn.textContent = "שמירת שינויים";

    const isOngoing = Boolean(task.isOngoing);
    if (ongoingToggleEl) ongoingToggleEl.checked = isOngoing;
    syncOngoingDeadlineState(isOngoing);

    document.getElementById("taskDescInput").value = task.description || "";
    deadlineInputEl.value = isOngoing ? "" : (task.deadline || "");
    deadlineInputEl.type = !isOngoing && task.deadline && task.deadline.includes("T") ? "datetime-local" : "text";
    document.getElementById("taskNotesInput").value = task.notes || "";

    selectedModalAssigneeIds = getTaskAssigneeIds(task);
    if (selectedModalAssigneeIds.length === 0 && currentUser) {
        selectedModalAssigneeIds = [currentUser.id];
    }
    const searchInput = document.getElementById("assigneeSearchInput");
    if (searchInput) searchInput.value = "";
    renderAssigneeChecklist("");

    modalOverlay.classList.remove("hidden");
}

function closeTaskModal() {
    editingTaskId = null;
    modalOverlay.classList.add("hidden");
}

document.getElementById("openModalBtn").addEventListener("click", openCreateModal);
document.getElementById("closeModalBtn").addEventListener("click", closeTaskModal);

modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeTaskModal();
});

function showSuccessPopup(message = "משימה חדשה הועלתה בהצלחה") {
    const toast = document.getElementById("successToast");
    const textEl = document.getElementById("successToastText");
    if (!toast || !textEl) return;

    textEl.textContent = message;
    toast.classList.remove("hidden");

    requestAnimationFrame(() => {
        toast.classList.add("show");
    });

    clearTimeout(toastTimeoutId);
    toastTimeoutId = setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.classList.add("hidden"), 200);
    }, 2800);
}

taskFormEl.addEventListener("submit", async (e) => {
    e.preventDefault();

    const desc = document.getElementById("taskDescInput").value.trim();
    const isOngoing = Boolean(ongoingToggleEl?.checked);
    const deadline = isOngoing ? "" : deadlineInputEl.value.trim();
    const notes = document.getElementById("taskNotesInput").value.trim();

    const validIds = selectedModalAssigneeIds.filter(id => ALLOWED_USER_IDS.has(id));
    if (!desc || validIds.length === 0) {
        alert("יש לבחור לפחות משתתף/ת אחד/ת למשימה.");
        return;
    }

    if (!isOngoing && !deadline) {
        alert('יש להזין תג"ב ביצוע או לסמן את המשימה כשוטפת.');
        return;
    }

    const assigneeObjs = validIds.map(id => USERS.find(u => u.id === id)).filter(Boolean);
    const primaryAssignee = assigneeObjs[0];
    const assigneeNames = assigneeObjs.map(u => u.displayName);

    if (editingTaskId) {
        const existing = allTasks.find(t => t.id === editingTaskId);
        if (!existing || !canCurrentUserManageTask(existing)) return;

        try {
            await update(ref(db, `unit_tasks/${existing.id}`), {
                description: desc,
                isOngoing: isOngoing,
                deadline: deadline,
                archived: isOngoing ? false : Boolean(existing.archived),
                completedAt: isOngoing ? null : (existing.completedAt || null),
                assigneeId: primaryAssignee.id,
                assigneeName: primaryAssignee.displayName,
                assigneeIds: validIds,
                assigneeNames: assigneeNames,
                notes: notes
            });

            closeTaskModal();
            showSuccessPopup("המשימה עודכנה בהצלחה");
        } catch (err) {
            console.error("שגיאה בעדכון משימה:", err);
            alert("לא ניתן לעדכן כרגע – בדקי את החיבור ל-Realtime Database.");
        }
        return;
    }

    try {
        const newTaskRef = push(tasksRef);
        await set(newTaskRef, {
            description: desc,
            isOngoing: isOngoing,
            deadline: deadline,
            assigneeId: primaryAssignee.id,
            assigneeName: primaryAssignee.displayName,
            assigneeIds: validIds,
            assigneeNames: assigneeNames,
            notes: notes,
            archived: false,
            createdBy: currentUser.id,
            createdByName: currentUser.displayName,
            createdAt: serverTimestamp()
        });

        e.target.reset();
        if (ongoingToggleEl) ongoingToggleEl.checked = false;
        syncOngoingDeadlineState(false);
        selectedModalAssigneeIds = [];
        closeTaskModal();
        showSuccessPopup("משימה חדשה הועלתה בהצלחה");
    } catch (err) {
        console.error("שגיאה בהעלאת משימה:", err);
        alert("לא ניתן לשמור כרגע – בדקי את חוקי הגישה ב-Realtime Database.");
    }
});

// פונקציות עזר
function formatDeadline(raw) {
    if (!raw) return "";
    if (raw.includes("T")) {
        const [datePart, timePart] = raw.split("T");
        const [, m, d] = datePart.split("-");
        return `${d}.${m} | ${timePart}`;
    }
    return raw;
}

function escapeHTML(str) {
    const div = document.createElement("div");
    div.textContent = str || "";
    return div.innerHTML;
}