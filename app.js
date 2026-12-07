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
    { id: "u29", username: "נועהבןחמו", password: "בןחמונועה", displayName: "ק. חינוך'", avatar: "" },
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
let ganttWeekOffset = 0;
let ganttAssigneeFilter = "all";
let editingTaskId = null;
let pendingDeleteTask = null;
let toastTimeoutId = null;

document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    applyBrandingLogos();
    populateAssigneeDropdowns();
    restoreSessionIfExists();
});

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

function populateAssigneeDropdowns() {
    const modalSelect = document.getElementById("taskAssigneeSelect");
    const adminFilter = document.getElementById("adminAssigneeFilter");
    const ganttFilter = document.getElementById("ganttUserFilter");

    modalSelect.innerHTML = `<option value="" disabled selected>בחר/י אחראי/ת לביצוע</option>`;
    adminFilter.innerHTML = `<option value="all">כל הצוות</option>`;
    ganttFilter.innerHTML = `<option value="all">כל החיילים</option>`;

    const sortedUsers = [...USERS].sort((a, b) => a.displayName.localeCompare(b.displayName, "he"));

    sortedUsers.forEach(u => {
        const opt1 = document.createElement("option");
        opt1.value = u.id;
        opt1.textContent = u.displayName;
        modalSelect.appendChild(opt1);

        const opt2 = document.createElement("option");
        opt2.value = u.id;
        opt2.textContent = u.displayName;
        adminFilter.appendChild(opt2);

        const opt3 = document.createElement("option");
        opt3.value = u.id;
        opt3.textContent = u.displayName;
        ganttFilter.appendChild(opt3);
    });
}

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
        setActiveTab("admin"); // מנהל נכנס ישר לדשבורד העל (אפשר גם לשנות ל-"mine")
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
    ganttWeekOffset = 0;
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

    const hasValidAssignee = Boolean(task.assigneeId && ALLOWED_USER_IDS.has(task.assigneeId));
    if (!hasValidAssignee) return false;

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
                .map(([id, task]) => ({ id, ...task }))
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

// אירועי ניווט בגאנט
document.getElementById("ganttPrevWeekBtn")?.addEventListener("click", () => {
    ganttWeekOffset -= 1;
    renderGanttChart();
});
document.getElementById("ganttNextWeekBtn")?.addEventListener("click", () => {
    ganttWeekOffset += 1;
    renderGanttChart();
});
document.getElementById("ganttTodayBtn")?.addEventListener("click", () => {
    ganttWeekOffset = 0;
    renderGanttChart();
});
document.getElementById("ganttUserFilter")?.addEventListener("change", (e) => {
    ganttAssigneeFilter = e.target.value;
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
            const nameA = USERS.find(u => u.id === a.assigneeId)?.displayName || a.assigneeName || "";
            const nameB = USERS.find(u => u.id === b.assigneeId)?.displayName || b.assigneeName || "";
            return nameA.localeCompare(nameB, "he");
        });
    }

    if (currentSort === "newest") {
        return copy;
    }

    return copy.sort((a, b) => {
        const timeA = a.deadline ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
        const timeB = b.deadline ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
        const safeA = Number.isNaN(timeA) ? Number.POSITIVE_INFINITY : timeA;
        const safeB = Number.isNaN(timeB) ? Number.POSITIVE_INFINITY : timeB;
        return safeA - safeB;
    });
}

function isTaskOverdue(deadlineRaw, isArchived) {
    if (!deadlineRaw || isArchived) return false;
    const targetTime = new Date(deadlineRaw).getTime();
    if (Number.isNaN(targetTime)) return false;
    return targetTime < Date.now();
}

function isTaskDueSoon(deadlineRaw, isArchived) {
    if (!deadlineRaw || isArchived) return false;
    const targetTime = new Date(deadlineRaw).getTime();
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

function isTaskAssignee(task) {
    if (!currentUser || !task) return false;
    return task.assigneeId === currentUser.id;
}

function canCurrentUserArchiveTask(task) {
    if (!currentUser || !task) return false;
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
            if (task.assigneeId !== selectedAssigneeFilter) return false;
        }
        if (activeTab === "archive") return task.archived === true;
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
        const assigneeObj = USERS.find(u => u.id === task.assigneeId);
        const assigneeName = assigneeObj ? assigneeObj.displayName : (task.assigneeName || "");
        const formattedDate = formatDeadline(task.deadline);
        const overdue = isTaskOverdue(task.deadline, task.archived);
        const creatorName = getCreatorLabel(task);
        const canArchive = canCurrentUserArchiveTask(task);
        const canManage = canCurrentUserManageTask(task);

        const card = document.createElement("article");
        card.className = `task-card-outer ${overdue ? "overdue" : ""}`;

        card.innerHTML = `
            <div class="task-card-header">
                <div class="assignee-chip">
                    <span class="assignee-dot">${escapeHTML(assigneeName.charAt(0))}</span>
                    <span>${escapeHTML(assigneeName)}</span>
                </div>
                ${formattedDate ? `<span class="deadline-tag">${overdue ? "עבר התג\"ב: " : 'תג"ב: '}${escapeHTML(formattedDate)}</span>` : ""}
            </div>

            <div class="task-card-inner">
                <h4 class="task-title-text">${escapeHTML(task.description)}</h4>
                ${task.notes ? `<p class="task-notes-text">${escapeHTML(task.notes)}</p>` : ""}
                <span class="task-creator-indicator">נוצר על ידי: ${escapeHTML(creatorName)}</span>
                
                <div class="task-card-actions">
                    ${canArchive && !task.archived
                        ? `<button class="action-pill-btn complete-btn" type="button">סיום והעברה לארכיון</button>`
                        : ""
                    }
                    ${canArchive && task.archived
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

// ================= תצוגה 2: גאנט עבודה (לכולם) =================
function getStartOfWeekSunday(offsetWeeks = 0) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    start.setDate(start.getDate() - start.getDay() + (offsetWeeks * 7));
    start.setHours(0, 0, 0, 0);
    return start;
}

function renderGanttChart() {
    const gridArea = document.getElementById("ganttGridArea");
    const rangeLabel = document.getElementById("ganttRangeLabel");
    if (!gridArea || !rangeLabel) return;

    const weekStart = getStartOfWeekSunday(ganttWeekOffset);
    const days = [];
    const hebrewDays = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
    const todayStr = new Date().toDateString();

    for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart);
        d.setDate(weekStart.getDate() + i);
        days.push({
            date: d,
            dayName: hebrewDays[i],
            label: `${d.getDate()}.${d.getMonth() + 1}`,
            isToday: d.toDateString() === todayStr
        });
    }

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    rangeLabel.textContent = `${days[0].label} - ${days[6].label}`;

    // סינון משימות פעילות שנגישות למשתמש
    let ganttTasks = allTasks.filter(t => !t.archived && canCurrentUserViewTask(t));
    if (isAdminUser(currentUser) && ganttAssigneeFilter !== "all") {
        ganttTasks = ganttTasks.filter(t => t.assigneeId === ganttAssigneeFilter);
    }

    // מיון לפי תג"ב קרוב
    ganttTasks.sort((a, b) => {
        const tA = a.deadline ? new Date(a.deadline).getTime() : Infinity;
        const tB = b.deadline ? new Date(b.deadline).getTime() : Infinity;
        return tA - tB;
    });

    if (ganttTasks.length === 0) {
        gridArea.innerHTML = `<div class="empty-state" style="padding: 24px;">אין משימות פתוחות להצגה בגאנט.</div>`;
        return;
    }

    let headerHtml = `
        <div class="gantt-header-row">
            <div class="gantt-corner-cell">משימה / אחראי</div>
            ${days.map(d => `
                <div class="gantt-day-cell ${d.isToday ? "is-today" : ""}">
                    <span>${d.dayName}</span>
                    <span>${d.label}</span>
                </div>
            `).join("")}
        </div>
    `;

    let rowsHtml = "";
    const msPerDay = 24 * 60 * 60 * 1000;

    ganttTasks.forEach(task => {
        const assigneeObj = USERS.find(u => u.id === task.assigneeId);
        const assigneeName = assigneeObj ? assigneeObj.displayName : (task.assigneeName || "");

        const createdDate = typeof task.createdAt === "number" ? new Date(task.createdAt) : new Date();
        createdDate.setHours(0, 0, 0, 0);

        let endDate = task.deadline ? new Date(task.deadline) : new Date(createdDate.getTime() + 2 * msPerDay);
        if (Number.isNaN(endDate.getTime())) endDate = new Date(createdDate.getTime() + 2 * msPerDay);
        endDate.setHours(23, 59, 59, 999);

        // אם תאריך הסיום מוקדם מהיצירה, נצמיד אותם
        const startDate = createdDate <= endDate ? createdDate : new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());

        // בדיקה אם המשימה חופפת לשבוע המוצג (או אם היא בחריגה ומציגים את השבוע הנוכחי)
        const overdue = isTaskOverdue(task.deadline, task.archived);
        const dueSoon = isTaskDueSoon(task.deadline, task.archived);

        let effectiveEnd = endDate;
        if (overdue && ganttWeekOffset === 0 && endDate < new Date()) {
            effectiveEnd = new Date(); // משימה בחריגה נמתחת עד היום כדי לבלוט
        }

        const overlapsWeek = startDate <= weekEnd && effectiveEnd >= weekStart;
        if (!overlapsWeek) return;

        const startIdx = Math.max(0, Math.floor((startDate - weekStart) / msPerDay));
        const endIdx = Math.min(6, Math.floor((effectiveEnd - weekStart) / msPerDay));
        const colStart = startIdx + 1;
        const colEnd = Math.max(colStart + 1, endIdx + 2);

        const statusClass = overdue ? "status-overdue" : (dueSoon ? "status-soon" : "");
        const shortDeadline = formatDeadline(task.deadline);

        rowsHtml += `
            <div class="gantt-task-row" data-task-id="${escapeHTML(task.id)}">
                <div class="gantt-task-meta">
                    <span class="gantt-task-title" title="${escapeHTML(task.description)}">${escapeHTML(task.description)}</span>
                    <span class="gantt-task-assignee">${escapeHTML(assigneeName)}</span>
                </div>
                <div class="gantt-timeline-track">
                    <div class="gantt-grid-bg">
                        ${days.map(d => `<span class="${d.isToday ? "is-today-col" : ""}"></span>`).join("")}
                    </div>
                    <div class="gantt-bar ${statusClass}" style="grid-column: ${colStart} / ${colEnd};" title="${escapeHTML(task.description)} (${escapeHTML(shortDeadline)})">
                        <span>${escapeHTML(task.description)}</span>
                        ${shortDeadline ? `<small>${escapeHTML(shortDeadline.split("|")[0].trim())}</small>` : ""}
                    </div>
                </div>
            </div>
        `;
    });

    if (!rowsHtml) {
        gridArea.innerHTML = `<div class="empty-state" style="padding: 24px;">אין משימות מתוכננות בטווח שבוע זה. עברי לשבוע הבא/הקודם.</div>`;
        return;
    }

    gridArea.innerHTML = `<div class="gantt-table">${headerHtml}${rowsHtml}</div>`;

    // לחיצה על בר בגאנט פותחת עריכה (למי שמורשה)
    gridArea.querySelectorAll(".gantt-task-row").forEach(row => {
        row.addEventListener("click", () => {
            const taskId = row.dataset.taskId;
            const task = allTasks.find(t => t.id === taskId);
            if (task && canCurrentUserManageTask(task)) {
                openEditModal(task);
            }
        });
    });
}

// ================= תצוגה 3: דשבורד על (מנהלים בלבד) =================
function renderAdminDashboard() {
    const container = document.getElementById("adminDashboardContainer");
    if (!container || !isAdminUser(currentUser)) return;

    const activeTasks = allTasks.filter(t => !t.archived);
    const archivedTasks = allTasks.filter(t => t.archived === true);
    const overdueTasks = activeTasks.filter(t => isTaskOverdue(t.deadline, false));
    const dueSoonTasks = activeTasks.filter(t => isTaskDueSoon(t.deadline, false));

    const totalTasks = allTasks.length;
    const completionRate = totalTasks > 0 ? Math.round((archivedTasks.length / totalTasks) * 100) : 0;

    // חישוב עומסים לכל חייל בצוות
    const memberStats = USERS.map(user => {
        const userActive = activeTasks.filter(t => t.assigneeId === user.id);
        const userOverdue = userActive.filter(t => isTaskOverdue(t.deadline, false));
        const userDone = archivedTasks.filter(t => t.assigneeId === user.id);
        return {
            user,
            openCount: userActive.length,
            overdueCount: userOverdue.length,
            doneCount: userDone.length
        };
    }).sort((a, b) => (b.overdueCount * 10 + b.openCount) - (a.overdueCount * 10 + a.openCount));

    const maxOpen = Math.max(1, ...memberStats.map(m => m.openCount));

    // רשימת חריגות ודחיפויות
    const urgentList = [...overdueTasks, ...dueSoonTasks].sort((a, b) => {
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
    });

    container.innerHTML = `
        <!-- כרטיסי מדדים ראשיים -->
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

        <!-- מוקד חריגות ודחיפויות -->
        <div class="admin-panel-card">
            <h3 class="admin-panel-title">
                <span>מוקד דחיפויות וחריגות (${urgentList.length})</span>
            </h3>
            ${urgentList.length === 0
                ? `<p style="font-size:0.82rem; opacity:0.75; margin:0;">אין כרגע משימות בחריגה או ב-24 השעות הקרובות.</p>`
                : urgentList.map(task => {
                    const isOver = isTaskOverdue(task.deadline, false);
                    const assigneeName = USERS.find(u => u.id === task.assigneeId)?.displayName || task.assigneeName || "";
                    return `
                        <div class="urgent-item ${isOver ? "" : "is-soon"}" data-urgent-id="${escapeHTML(task.id)}">
                            <div class="urgent-item-main">
                                <span class="urgent-item-title">${escapeHTML(task.description)}</span>
                                <span class="urgent-item-sub">אחראי/ת: ${escapeHTML(assigneeName)} • תג"ב: ${escapeHTML(formatDeadline(task.deadline))}</span>
                            </div>
                            <span class="mini-badge ${isOver ? "overdue" : "open"}">${isOver ? "חריגה" : "דחוף"}</span>
                        </div>
                    `;
                }).join("")
            }
        </div>

        <!-- התפלגות עומסים לפי חייל -->
        <div class="admin-panel-card">
            <h3 class="admin-panel-title">
                <span>עומס משימות לפי חייל/ת</span>
                <span style="font-size:0.72rem; font-weight:400; opacity:0.7;">לחיצה לסינון</span>
            </h3>
            <div class="workload-list">
                ${memberStats.map(stat => {
                    const normalOpen = Math.max(0, stat.openCount - stat.overdueCount);
                    const normalPct = Math.round((normalOpen / maxOpen) * 100);
                    const overduePct = Math.round((stat.overdueCount / maxOpen) * 100);

                    return `
                        <div class="workload-row" data-filter-user="${escapeHTML(stat.user.id)}">
                            <div class="workload-row-top">
                                <span>${escapeHTML(stat.user.displayName)}</span>
                                <div class="workload-badges">
                                    ${stat.overdueCount > 0 ? `<span class="mini-badge overdue">${stat.overdueCount} חורגות</span>` : ""}
                                    <span class="mini-badge open">${stat.openCount} פתוחות</span>
                                    <span class="mini-badge done">${stat.doneCount} הושלמו</span>
                                </div>
                            </div>
                            <div class="workload-bar-bg">
                                <div class="workload-bar-fill-overdue" style="width: ${overduePct}%"></div>
                                <div class="workload-bar-fill-active" style="width: ${normalPct}%"></div>
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
        </div>
    `;

    // לחיצה על חייל בדשבורד מעבירה ללשונית שוטפות מסוננת עליו
    container.querySelectorAll(".workload-row").forEach(row => {
        row.addEventListener("click", () => {
            const uid = row.dataset.filterUser;
            selectedAssigneeFilter = uid;
            const filterSelect = document.getElementById("adminAssigneeFilter");
            if (filterSelect) filterSelect.value = uid;
            setActiveTab("active");
        });
    });

    // לחיצה על משימה דחופה פותחת אותה לעריכה
    container.querySelectorAll(".urgent-item").forEach(item => {
        item.addEventListener("click", () => {
            const task = allTasks.find(t => t.id === item.dataset.urgentId);
            if (task) openEditModal(task);
        });
    });
}

// ================= פעולות CRUD מול Firebase =================
async function toggleArchiveTask(task, archiveState) {
    if (!canCurrentUserArchiveTask(task)) return;
    try {
        await update(ref(db, `unit_tasks/${task.id}`), { archived: archiveState });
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

function openCreateModal() {
    editingTaskId = null;
    const titleEl = document.getElementById("modalTitle");
    const submitBtn = document.getElementById("submitTaskBtn");
    if (titleEl) titleEl.textContent = "הוספת משימה חדשה";
    if (submitBtn) submitBtn.textContent = "העלאת אירוע";

    taskFormEl.reset();
    const deadlineInput = document.getElementById("taskDeadlineInput");
    deadlineInput.type = "text";
    document.getElementById("taskAssigneeSelect").value = currentUser.id;
    modalOverlay.classList.remove("hidden");
}

function openEditModal(task) {
    if (!canCurrentUserManageTask(task)) return;

    editingTaskId = task.id;
    const titleEl = document.getElementById("modalTitle");
    const submitBtn = document.getElementById("submitTaskBtn");
    if (titleEl) titleEl.textContent = "עריכת משימה";
    if (submitBtn) submitBtn.textContent = "שמירת שינויים";

    document.getElementById("taskDescInput").value = task.description || "";
    const deadlineInput = document.getElementById("taskDeadlineInput");
    deadlineInput.value = task.deadline || "";
    deadlineInput.type = task.deadline && task.deadline.includes("T") ? "datetime-local" : "text";
    document.getElementById("taskAssigneeSelect").value = task.assigneeId || currentUser.id;
    document.getElementById("taskNotesInput").value = task.notes || "";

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
    const deadline = document.getElementById("taskDeadlineInput").value.trim();
    const assigneeId = document.getElementById("taskAssigneeSelect").value;
    const notes = document.getElementById("taskNotesInput").value.trim();
    const assigneeObj = USERS.find(u => u.id === assigneeId);

    if (!desc || !assigneeObj) return;

    if (editingTaskId) {
        const existing = allTasks.find(t => t.id === editingTaskId);
        if (!existing || !canCurrentUserManageTask(existing)) return;

        try {
            await update(ref(db, `unit_tasks/${existing.id}`), {
                description: desc,
                deadline: deadline,
                assigneeId: assigneeObj.id,
                assigneeName: assigneeObj.displayName,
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
            deadline: deadline,
            assigneeId: assigneeObj.id,
            assigneeName: assigneeObj.displayName,
            notes: notes,
            archived: false,
            createdBy: currentUser.id,
            createdByName: currentUser.displayName,
            createdAt: serverTimestamp()
        });

        e.target.reset();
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