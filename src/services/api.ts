export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/$/, "");



// QRPASS_STABILITY_V1: share concurrent authenticated read requests, never retry writes.
const qrReadInFlight = new Map<string, Promise<Response>>();
const qrReadBackoff = new Map<string, {until: number; failures: number}>();
// QRPASS_TAB_IDENTITY_GUARD_V1
async function qrStableRead(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const bearer = new Headers(init?.headers).get('authorization');
  if (typeof input === 'string' && input.startsWith(API_URL + '/') && bearer?.startsWith('Bearer ')) {
    init = { ...init, credentials: 'omit', cache: 'no-store' };
  }
  const method = (init?.method || 'GET').toUpperCase();
  if (method !== 'GET') {
    qrReadInFlight.clear();
    try { return await window.fetch(input, init); }
    finally { qrReadInFlight.clear(); }
  }
  if (typeof input !== 'string' || init?.signal || init?.body) return window.fetch(input, init);
  const headers = new Headers(init?.headers);
  const auth = headers.get('authorization');
  if (!auth || auth === 'Bearer null' || !input.startsWith(API_URL + '/')) return window.fetch(input, init);
  // Restrict coalescing/backoff to frequently polled, read-only endpoints.
  const endpoint = input.slice(API_URL.length).split('?')[0];
  if (!['/account','/notifications','/lost-found','/items/qr-codes','/items/pending'].includes(endpoint)) return window.fetch(input, init);
  const key = JSON.stringify([input, Array.from(headers.entries()).sort(), init?.credentials || '', init?.cache || '']);
  const pending = qrReadInFlight.get(key);
  if (pending) return (await pending).clone();
  const delay = qrReadBackoff.get(key);
  if (delay && delay.until > Date.now()) throw new Error('Service temporarily unavailable. Please retry shortly.');
  const fail = () => {
    const failures = Math.min((qrReadBackoff.get(key)?.failures || 0) + 1, 5);
    qrReadBackoff.set(key, { failures, until: Date.now() + Math.min(30000, 2000 * 2 ** (failures - 1)) });
    if (qrReadBackoff.size > 100) qrReadBackoff.delete(qrReadBackoff.keys().next().value!);
  };
  const task = (async () => {
    try {
      const response = await window.fetch(input, init);
      if ([429, 502, 503, 504].includes(response.status)) fail();
      else qrReadBackoff.delete(key);
      return response;
    } catch (error) { fail(); throw error; }
  })();
  qrReadInFlight.set(key, task);
  try { return (await task).clone(); }
  finally { if (qrReadInFlight.get(key) === task) qrReadInFlight.delete(key); }
}

// Only upgrade URLs belonging to our configured HTTPS backend. Leave local development alone.
export function qrpassSecureImageUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  try {
    const backend = new URL(API_URL);
    const image = new URL(value);
    if (backend.protocol === 'https:' && image.protocol === 'http:' && image.host === backend.host) {
      image.protocol = 'https:';
      return image.toString();
    }
  } catch { /* relative paths and non-URL values remain unchanged */ }
  return value;
}

async function qrFetch(

  input: RequestInfo | URL,

  init?: RequestInit

): Promise<Response> {

  const response =

    await qrStableRead(input, init);

  if (response.status === 401) {

    try {

      const data =

        await response.clone().json();



      const message =

        String(

          data?.message ?? ""

        );



      if (
        new Headers(init?.headers).get("authorization") === `Bearer ${sessionStorage.getItem("token")}` && sessionStorage.getItem("token") &&
        message.includes(

          "session has expired due to inactivity"

        )

      ) {

        sessionStorage.removeItem(

          "token"

        );



        sessionStorage.removeItem(

          "user"

        );



        sessionStorage.removeItem(

          "role"

        );



        alert(

          "Your session has expired due to inactivity. Please log in again."

        );



        window.location.reload();

      }

    } catch {

      // Ignore JSON parsing errors.

    }

  }



  return response;

}



const fetch = qrFetch;



export async function login(

  username: string,

  password: string

) {

  const response = await qrFetch(`${API_URL}/login`, {

    method: "POST",

    headers: {

      "Content-Type": "application/json",

      Accept: "application/json",

    },

    body: JSON.stringify({

      username,

      password,

    }),

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(data.message || "Login failed.");

  }



  return data;

}



export async function register(

  name: string,

  email: string,

  username: string,

  password: string,

  role: string,

  college: string,

  yearLevel: string,

  contactNumber: string,
  verificationCode?: string // QRPASS_GMAIL_VERIFICATION_V1
) {

  const response = await fetch(`${API_URL}/register`, {

    method: "POST",

    headers: {

      "Content-Type": "application/json",

      Accept: "application/json",

    },

    body: JSON.stringify({

      name,

      email,

      username,

      password,

      role,
      college,
      year_level: yearLevel,
      contact_number: contactNumber,
      verification_code: verificationCode,

    }),

  });



  const data = await response.json();



  if (!response.ok) {

    if (data.errors) {

      const firstError = Object.values(data.errors)[0] as string[];

      throw new Error(firstError[0]);

    }



    throw new Error(data.message || "Registration failed.");

  }



  return data;

}



export async function getItems() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/items`, {

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(data.message || "Failed to load items.");

  }



  return data;

}



export async function getMyQRCodes() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/items/qr-codes`,

    {

      method: "GET",

      headers: {

        Accept: "application/json",

        Authorization: `Bearer ${token}`,

      },

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to load QR codes."

    );

  }



  return data;

}



export async function createItem(item: {

  item_name: string;

  brand_model: string;

  serial_number: string;

  color: string;

  item_type: string;

  purpose: string;

}) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/items`, {

    method: "POST",

    headers: {

      "Content-Type": "application/json",

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

    body: JSON.stringify(item),

  });



  const data = await response.json();



  if (!response.ok) {

    if (data.errors) {

      const firstError = Object.values(data.errors)[0] as string[];

      throw new Error(firstError[0]);

    }



    throw new Error(data.message || "Item registration failed.");

  }



  return data;

}

export async function deleteRegisteredItem(
  id: number
) {
  const token =
    sessionStorage.getItem(
      "token"
    );

  const response =
    await qrFetch(
      `${API_URL}/items/${id}`,
      {
        method: "DELETE",
        headers: {
          Accept:
            "application/json",
          Authorization:
            `Bearer ${token}`,
        },
      }
    );

  const data =
    await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
        "Failed to delete permit."
    );
  }

  return data;
}


export async function getPendingItems() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/items/pending`, {

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(data.message || "Failed to load pending items.");

  }



  return data;

}



export async function approveItem(id: number) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/items/${id}/approve`, {

    method: "PUT",

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(data.message || "Failed to approve item.");

  }



  return data;

}



export async function verifyItem(code: string) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/items/verify`, {

    method: "POST",

    headers: {

      "Content-Type": "application/json",

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

    body: JSON.stringify({

      code,

    }),

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(data.message || "Item verification failed.");

  }



  return data;

}



export async function createScanLog(

  registeredItemId: number,

  gate: string,

  direction: "IN" | "OUT"

) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/scan-logs`, {

    method: "POST",

    headers: {

      "Content-Type": "application/json",

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

    body: JSON.stringify({

      registered_item_id: registeredItemId,

      gate,

      direction,

    }),

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(data.message || "Failed to save scan log.");

  }



  return data;

}



export async function getScanLogs() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/scan-logs`, {

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(data.message || "Failed to load scan logs.");

  }



  return data;

}



export async function getSecurityReports() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/security-reports`,

    {

      method: "GET",

      headers: {

        Accept: "application/json",

        Authorization: `Bearer ${token}`,

      },

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to load security reports."

    );

  }



  return data;

}



export async function getAllItems() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/items/all`, {

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(data.message || "Failed to load registered items.");

  }



  return data;

}



export async function getSecurityIncidents() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/security-incidents`, {

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to load security incidents."

    );

  }



  return data;

}



export async function createSecurityIncident(data: {
  registered_item_id?: number | null;
  scanned_code?: string | null;
  incident_type: string;

  item_name?: string | null;
  serial_number?: string | null;

  owner_name?: string | null;
  owner_id_number?: string | null;

  carrier_name?: string | null;
  carrier_id_number?: string | null;

  direction?: "IN" | "OUT" | null;

  gate: string;
  description?: string | null;
}) {
  const token = sessionStorage.getItem("token");

  const response = await fetch(`${API_URL}/security-incidents`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const responseData = await response.json();

  if (!response.ok) {
    if (responseData.errors) {
      const firstError = Object.values(responseData.errors)[0];

      if (Array.isArray(firstError) && firstError.length > 0) {
        throw new Error(String(firstError[0]));
      }
    }

    throw new Error(
      responseData.message || "Failed to record security incident."
    );
  }

  return responseData;
}

export async function resolveSecurityIncident(
  id: number,
  resolutionType: string,
  resolutionDetails: string
) {
  const token = sessionStorage.getItem("token");

  const response = await fetch(
    `${API_URL}/security-incidents/${id}/resolve`,
    {
      method: "PUT",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        resolution_type: resolutionType,
        resolution_details: resolutionDetails,
      }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    if (data.errors) {
      const firstError = Object.values(
        data.errors
      )[0];

      if (
        Array.isArray(firstError) &&
        firstError.length > 0
      ) {
        throw new Error(
          String(firstError[0])
        );
      }
    }

    throw new Error(
      data.message ||
        "Failed to resolve security incident."
    );
  }

  return data;
}


export async function getLostFoundItems() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/lost-found`, {

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to load Lost & Found items."

    );

  }



  // QRPASS_LF_PHOTO_VERSION_V3: stable per saved photo, use active API host.
  for (const rows of [data?.items, data?.lost_found_items, Array.isArray(data) ? data : null]) {
    if (!Array.isArray(rows)) continue;
    for (const item of rows) {
      if (!item || !item.id) continue;
      if (item.photo_path === null) { item.photo_url = null; continue; }
      if (!item.photo_url && !item.photo_path) continue;
      const version = encodeURIComponent(String(item.photo_path || item.updated_at || ''));
      item.photo_url = API_URL + '/lost-found-photo/' + encodeURIComponent(String(item.id)) + '?v=' + version;
    }
  }
  return data;

}







// QRPASS_CLAIM_PROOF_IMAGES_V1
export async function claimLostFoundItem(id: number, details: {contact_number:string; item_description:string; identifying_features:string; date_lost:string; location_lost:string}, proofImages:File[] = []) {
  const token=sessionStorage.getItem("token");
  const form=new FormData();Object.entries(details).forEach(([key,value])=>form.append(key,value));proofImages.forEach(file=>form.append("proof_images[]",file));
  const response=await fetch(API_URL+"/lost-found/"+id+"/claim",{method:proofImages.length?"POST":"PUT",headers:{Accept:"application/json",Authorization:"Bearer "+token,...(!proofImages.length?{"Content-Type":"application/json"}:{})},body:proofImages.length?form:JSON.stringify(details)});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(Object.values(data.errors??{}).flat().join(" ")||data.message||"Failed to submit claim (HTTP "+response.status+").");return data;
}

// QRPASS_NOTIFICATION_LIFECYCLE_V1
export async function clearReadNotifications() {
  const token = sessionStorage.getItem("token");
  const response = await fetch(`${API_URL}/notifications/read`, {
    method: "DELETE",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Failed to clear read notifications.");
  return data;
}

export async function getNotifications() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/notifications`, {

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to load notifications."

    );

  }



  return data;

}



export async function markNotificationRead(id: number) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/notifications/${id}/read`,

    {

      method: "PUT",

      headers: {

        Accept: "application/json",

        Authorization: `Bearer ${token}`,

      },

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to mark notification as read."

    );

  }



  return data;

}



export async function markAllNotificationsRead() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/notifications/read-all`,

    {

      method: "PUT",

      headers: {

        Accept: "application/json",

        Authorization: `Bearer ${token}`,

      },

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to mark all notifications as read."

    );

  }



  return data;

}



export async function getDashboard() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/dashboard`, {

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to load dashboard data."

    );

  }



  return data;

}



export async function getSystemRecords() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/system-records`, {

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to load system records."

    );

  }



  return data;

}







export async function getReports() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/reports`, {

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to load report data."

    );

  }



  return data;

}



// =========================================================

// SYSTEM SETTINGS

// =========================================================



export async function getSystemSettings() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/system-settings`,

    {

      method: "GET",

      headers: {

        Accept: "application/json",

        Authorization: `Bearer ${token}`,

      },

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to load system settings."

    );

  }



  return data;

}



export async function updateSystemSettings(settings: {

  system_name: string;

  institution: string;

  academic_year: string;

  semester: string;

  session_timeout: number;

  max_login_attempts: number;

  qr_code_validity_months: number;
  qr_code_validity_minutes?: number | null;

  two_factor_enabled: boolean;

}) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/system-settings`,

    {

      method: "PUT",

      headers: {

        Accept: "application/json",

        "Content-Type": "application/json",

        Authorization: `Bearer ${token}`,

      },

      body: JSON.stringify({...settings, qr_code_validity_minutes: null}),

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to update system settings."

    );

  }



  return data;

}



// =========================================================

// AUDIT LOGS

// =========================================================



export const AUDIT_API_URL = API_URL.endsWith("/api") ? API_URL : API_URL + "/api";

export async function getAuditLogs(params?: {

  search?: string;

  event_type?: string;

  status?: string;

  module?: string;

  date?: string;

  limit?: number;
  view?: "activity" | "manage";
  activity?: string;
  sort?: "newest" | "oldest";
  from?: string;
  before?: string;
  cursor?: string;
  ids_only?: string;
  ids?: string;

}) {

  const token = sessionStorage.getItem("token");



  const query = new URLSearchParams();



  if (params?.search) {

    query.set("search", params.search);

  }



  if (params?.event_type) {

    query.set("event_type", params.event_type);

  }



  if (params?.status) {

    query.set("status", params.status);

  }



  if (params?.module) {

    query.set("module", params.module);

  }



  if (params?.date) {

    query.set("date", params.date);

  }



  if (params?.limit) {

    query.set("limit", String(params.limit));

  }



  for (const key of ["view", "activity", "sort", "from", "before", "cursor", "ids_only", "ids"] as const) {
    const value = params?.[key];
    if (value) query.set(key, value);
  }

  const queryString = query.toString();



  const response = await fetch(

    `${AUDIT_API_URL}/audit-logs${

      queryString ? `?${queryString}` : ""

    }`,

    {

      method: "GET",
      cache: "no-store",

      headers: {

        Accept: "application/json",

        Authorization: `Bearer ${token}`,

      },

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to load audit logs."

    );

  }



  return data;

}



export async function getUsers() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/users`,

    {

      method: "GET",

      headers: {

        Accept: "application/json",

        Authorization: `Bearer ${token}`,

      },

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message || "Failed to load users."

    );

  }



  return data;

}



export async function updateUserStatus(

  id: number,

  status: "approved" | "inactive"

) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/users/${id}/status`,

    {

      method: "PUT",

      headers: {

        Accept: "application/json",

        "Content-Type": "application/json",

        Authorization: `Bearer ${token}`,

      },

      body: JSON.stringify({

        status,

      }),

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to update user status."

    );

  }



  return data;

}



export async function createUser(userData: {

  name: string;

  email: string;

  username: string;

  role: "student" | "security" | "pco" | "sysadmin";

  password: string;
  contact_number?: string | null; // QRPASS_ACCOUNT_CREATED_V1
  college?: string | null;
  year_level?: string | null; // QRPASS_STUDENT_ACADEMIC_V105: typed student fields

}) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/users`,

    {

      method: "POST",



      headers: {

        Accept: "application/json",

        "Content-Type": "application/json",

        Authorization: `Bearer ${token}`,

      },



      body: JSON.stringify(userData),

    }

  );



  const data = await response.json();



  if (!response.ok) {

    if (data.errors) {

      const firstError = Object.values(

        data.errors

      )[0];



      if (

        Array.isArray(firstError) &&

        firstError.length > 0

      ) {

        throw new Error(

          String(firstError[0])

        );

      }

    }



    throw new Error(

      data.message ||

        "Failed to create user account."

    );

  }



  return data;

}



export async function updateUser(

  id: number,

  userData: {

    name: string;

    email: string;

    contact_number?: string | null;

    username: string;

    role: "student" | "security" | "pco" | "sysadmin";
    college?: string | null;
    year_level?: string | null; // QRPASS_STUDENT_ACADEMIC_V105: typed student fields

  }

) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/users/${id}`,

    {

      method: "PUT",



      headers: {

        Accept: "application/json",

        "Content-Type": "application/json",

        Authorization: `Bearer ${token}`,

      },



      body: JSON.stringify(userData),

    }

  );



  const data = await response.json();



  if (!response.ok) {

    if (data.errors) {

      const firstError = Object.values(

        data.errors

      )[0];



      if (

        Array.isArray(firstError) &&

        firstError.length > 0

      ) {

        throw new Error(

          String(firstError[0])

        );

      }

    }



    throw new Error(

      data.message ||

        "Failed to update user account."

    );

  }



  return data;

}



export async function logout() {

  const token = sessionStorage.getItem("token");



  if (!token) {

    return {

      message: "No active session.",

    };

  }



  const response = await fetch(

    `${API_URL}/logout`,

    {

      method: "POST",



      headers: {

        Accept: "application/json",

        "Content-Type": "application/json",

        Authorization: `Bearer ${token}`,

      },

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to log out."

    );

  }



  return data;

}



export async function createLostFoundItem(data: {
  report_type: "found" | "lost";

  // Found report
  found_by_identifier?: string;
  location_found?: string;
  date_found?: string;

  // Lost report
  lost_by_identifier?: string;
  location_lost?: string;
  date_lost?: string;

  // Shared item details
  item_name: string;
  category?: string;
  brand_model?: string;
  color?: string;
  description?: string;

  // Optional photo
  photo?: File | null;
}) {
  const token = sessionStorage.getItem("token");

  const formData = new FormData();

  formData.append(
    "report_type",
    data.report_type
  );

  formData.append(
    "item_name",
    data.item_name
  );

  if (data.category) {
    formData.append(
      "category",
      data.category
    );
  }

  if (data.brand_model) {
    formData.append(
      "brand_model",
      data.brand_model
    );
  }

  if (data.color) {
    formData.append(
      "color",
      data.color
    );
  }

  if (data.description) {
    formData.append(
      "description",
      data.description
    );
  }

  /*
  |--------------------------------------------------------------------------
  | FOUND REPORT
  |--------------------------------------------------------------------------
  */

  if (
    data.report_type === "found"
  ) {
    if (
      data.found_by_identifier
    ) {
      formData.append(
        "found_by_identifier",
        data.found_by_identifier
      );
    }

    if (data.location_found) {
      formData.append(
        "location_found",
        data.location_found
      );
    }

    if (data.date_found) {
      formData.append(
        "date_found",
        data.date_found
      );
    }
  }

  /*
  |--------------------------------------------------------------------------
  | LOST REPORT
  |--------------------------------------------------------------------------
  */

  if (
    data.report_type === "lost"
  ) {
    if (
      data.lost_by_identifier
    ) {
      formData.append(
        "lost_by_identifier",
        data.lost_by_identifier
      );
    }

    if (data.location_lost) {
      formData.append(
        "location_lost",
        data.location_lost
      );
    }

    if (data.date_lost) {
      formData.append(
        "date_lost",
        data.date_lost
      );
    }
  }

  /*
  |--------------------------------------------------------------------------
  | PHOTO
  |--------------------------------------------------------------------------
  */

  if (data.photo) {
    formData.append(
      "photo",
      data.photo
    );
  }

  const response = await fetch(
    `${API_URL}/lost-found`,
    {
      method: "POST",

      headers: {
        Accept: "application/json",
        Authorization:
          `Bearer ${token}`,
      },

      body: formData,
    }
  );

  const result =
    await response.json();

  if (!response.ok) {
    if (result.errors) {
      const firstError =
        Object.values(
          result.errors
        )[0];

      if (
        Array.isArray(firstError) &&
        firstError.length > 0
      ) {
        throw new Error(
          String(firstError[0])
        );
      }
    }

    throw new Error(
      result.message ||
        "Failed to save Lost & Found report."
    );
  }

  return result;
}


export async function updateLostFoundItem(
  id: number,
  data: {
    item_name: string;
    category?: string;
    brand_model?: string;
    color?: string;
    description?: string;

    found_by_identifier?: string;
    location_found?: string;
    date_found?: string;

    lost_by_identifier?: string;
    location_lost?: string;
    date_lost?: string;
  }
) {
  const token = sessionStorage.getItem("token");

  const response = await fetch(
    `${API_URL}/lost-found/${id}`,
    {
      method: "PUT",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    if (result.errors) {
      const firstError = Object.values(
        result.errors
      )[0];

      if (
        Array.isArray(firstError) &&
        firstError.length > 0
      ) {
        throw new Error(
          String(firstError[0])
        );
      }
    }

    throw new Error(
      result.message ||
        "Failed to update Lost & Found report."
    );
  }

  return result;
}


export async function markLostFoundRecovered(

  id: number,

  data?: {

    found_by_identifier: string;

    location_found: string;

    date_found: string;

  } | {claimant_id:number; id_verified:boolean; description_verified:boolean; proof_verified:boolean}

) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/lost-found/${id}/recovered`,

    {

      method: "PUT",



      headers: {

        Accept: "application/json",

        "Content-Type": "application/json",

        Authorization: `Bearer ${token}`,

      },



      body: data

        ? JSON.stringify(data)

        : JSON.stringify({}),

    }

  );



  const result = await response.json();



  if (!response.ok) {

    if (result.errors) {

      const firstError =

        Object.values(result.errors)[0];



      if (

        Array.isArray(firstError) &&

        firstError.length > 0

      ) {

        throw new Error(

          String(firstError[0])

        );

      }

    }



    throw new Error(

      result.message ||

        "Failed to mark the item as recovered."

    );

  }



  return result;

}

// ============================================================================

// PASSWORD RESET

// ============================================================================



export async function requestPasswordReset(

  email: string

) {

  const response = await fetch(

    `${API_URL}/forgot-password`,

    {

      method: "POST",

      headers: {

        "Content-Type": "application/json",

        Accept: "application/json",

      },

      body: JSON.stringify({

        email,

      }),

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Unable to send verification code."

    );

  }



  return data;

}





export async function verifyPasswordResetCode(

  email: string,

  code: string

) {

  const response = await fetch(

    `${API_URL}/verify-reset-code`,

    {

      method: "POST",

      headers: {

        "Content-Type": "application/json",

        Accept: "application/json",

      },

      body: JSON.stringify({

        email,

        code,

      }),

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Invalid verification code."

    );

  }



  return data;

}





export async function resetPassword(

  email: string,

  code: string,

  password: string

) {

  const response = await fetch(

    `${API_URL}/reset-password`,

    {

      method: "POST",

      headers: {

        "Content-Type": "application/json",

        Accept: "application/json",

      },

      body: JSON.stringify({

        email,

        code,

        password,

        password_confirmation: password,

      }),

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Unable to reset password."

    );

  }



  return data;

}

// ============================================================

// ACCOUNT SETTINGS

// ============================================================



// QRPASS_ACCOUNT_PHOTO_SYNC_V1
function qrpassNormalizeAccountPhoto(data: any) {
  const normalize = (user: any) => {
    if (!user || !Object.prototype.hasOwnProperty.call(user, 'profile_photo')) return;
    const photo = user.profile_photo;
    user.profile_photo_url = typeof photo === 'string' && photo
      ? API_URL.replace(/\/api\/?$/, '') + '/storage/' + photo.split('/').map(encodeURIComponent).join('/')
      : null;
  };
  normalize(data);
  normalize(data?.user);
  return data;
}

export async function getAccount() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/account`, {

    method: "GET",

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

  });



  const data = await response.json();



  if (!response.ok) {

    throw new Error(data.message || "Failed to load account.");

  }



  return qrpassNormalizeAccountPhoto(data);

}



export async function updateAccountProfile(payload: {

  name: string;

  email?: string;
  profilePhoto?: File | null;

}) {

  const token = sessionStorage.getItem("token");



  // QRPASS_ACCOUNT_SAVE_ONLY_V1
  const form = new FormData();
  form.append("_method", "PUT");
  form.append("name", payload.name);
  if (payload.email !== undefined) form.append("email", payload.email);
  if (payload.profilePhoto === null) form.append("photo_action", "remove");
  else if (payload.profilePhoto) {
    form.append("photo_action", "replace");
    form.append("profile_photo", payload.profilePhoto);
  }
  const response = await fetch(`${API_URL}/account/profile`, {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    body: form,
  });

  const data = await response.json();



  if (!response.ok) {

    throw {

      message: data.message || "Failed to update account.",

      errors: data.errors || {},

    };

  }



  return qrpassNormalizeAccountPhoto(data);

}



export async function updateAccountPassword(payload: {

  current_password: string;

  password: string;

  password_confirmation: string;

}) {

  const token = sessionStorage.getItem("token");



  const response = await fetch(`${API_URL}/account/password`, {

    method: "PUT",

    headers: {

      Accept: "application/json",

      "Content-Type": "application/json",

      Authorization: `Bearer ${token}`,

    },

    body: JSON.stringify(payload),

  });



  const data = await response.json();



  if (!response.ok) {

    throw {

      message: data.message || "Failed to change password.",

      errors: data.errors || {},

    };

  }



  return data;

}



export async function uploadAccountProfilePhoto(file: File) {

  const token = sessionStorage.getItem("token");



  const formData = new FormData();

  formData.append("profile_photo", file);



  const response = await fetch(`${API_URL}/account/profile-photo`, {

    method: "POST",

    headers: {

      Accept: "application/json",

      Authorization: `Bearer ${token}`,

    },

    body: formData,

  });



  const data = await response.json();



  if (!response.ok) {

    throw {

      message: data.message || "Failed to upload profile photo.",

      errors: data.errors || {},

    };

  }



  return qrpassNormalizeAccountPhoto(data);

}



export async function removeAccountProfilePhoto() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/account/profile-photo`,

    {

      method: "DELETE",

      headers: {

        Accept: "application/json",

        Authorization: `Bearer ${token}`,

      },

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to remove profile photo."

    );

  }



  return qrpassNormalizeAccountPhoto(data);

}





export async function getActiveSessions() {

  const token = sessionStorage.getItem("token");



  const response = await fetch(

    `${API_URL}/active-sessions`,

    {

      method: "GET",

      headers: {

        Accept: "application/json",

        Authorization: `Bearer ${token}`,

      },

    }

  );



  const data = await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to load active sessions."

    );

  }



  return data;

}





export async function revokeActiveSession(

  id: number

) {

  const token =

    sessionStorage.getItem("token");



  const response =

    await qrFetch(

      `${API_URL}/active-sessions/${id}`,

      {

        method: "DELETE",

        headers: {

          Accept:

            "application/json",

          Authorization:

            `Bearer ${token}`,

        },

      }

    );



  const data =

    await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to revoke session."

    );

  }



  return data;

}





export async function getRolePermissions() {

  const token =

    sessionStorage.getItem("token");



  const response =

    await qrFetch(

      `${API_URL}/role-permissions`,

      {

        method: "GET",

        headers: {

          Accept:

            "application/json",

          Authorization:

            `Bearer ${token}`,

        },

      }

    );



  const data =

    await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to load role permissions."

    );

  }



  return data;

}





export async function updateRolePermissions(

  role: string,

  permissions: {

    register_items: boolean;

    view_qr_codes: boolean;

    approve_requests: boolean;

    scan_verify: boolean;

    view_reports: boolean;

    manage_users: boolean;

  }

) {

  const token =

    sessionStorage.getItem("token");



  const response =

    await qrFetch(

      `${API_URL}/role-permissions/${role}`,

      {

        method: "PUT",



        headers: {

          Accept:

            "application/json",

          "Content-Type":

            "application/json",

          Authorization:

            `Bearer ${token}`,

        },



        body:

          JSON.stringify(

            permissions

          ),

      }

    );



  const data =

    await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to update role permissions."

    );

  }



  return data;

}

export async function getPerformance() {

  const token =

    sessionStorage.getItem("token");



  const response =

    await qrFetch(

      `${API_URL}/performance`,

      {

        method: "GET",



        headers: {

          Accept:

            "application/json",



          Authorization:

            `Bearer ${token}`,

        },

      }

    );



  const data =

    await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to load performance data."

    );

  }



  return data;

}



export async function getSessionPolicy() {

  const token =

    sessionStorage.getItem("token");



  const response =

    await qrFetch(

      `${API_URL}/session-policy`,

      {

        method: "GET",

        headers: {

          Accept:

            "application/json",

          Authorization:

            `Bearer ${token}`,

        },

      }

    );



  const data =

    await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Failed to load session policy."

    );

  }



  return data;

}

export async function verifyTwoFactor(

  challengeToken: string,

  code: string

) {

  const response =

    await qrFetch(

      `${API_URL}/verify-2fa`,

      {

        method: "POST",



        headers: {

          Accept:

            "application/json",



          "Content-Type":

            "application/json",

        },



        body:

          JSON.stringify({

            challenge_token:

              challengeToken,



            code:

              code,

          }),

      }

    );



  const data =

    await response.json();



  if (!response.ok) {

    throw new Error(

      data.message ||

        "Two-factor verification failed."

    );

  }



  return data;

}

// =========================================================

// QRPASS_PERMANENT_ACCESS_V91 — no DELETE operation.
export async function revokeUserAccessV91(id: number, reason: string): Promise<{message: string}> {
  const token = sessionStorage.getItem('token');
  const response = await fetch(`${API_URL}/users/${id}/revoke`, {
    method: 'PUT',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ reason }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || 'Unable to revoke account access.');
  return body;
}
export async function permanentlyRevokeUserOfficeV3(id: number, reason: string): Promise<{message:string}> {
  const token = sessionStorage.getItem('token');
  const response = await fetch(`${API_URL}/users/${id}/permanent-revoke`, {
    method:'PUT', headers:{Accept:'application/json','Content-Type':'application/json',Authorization:`Bearer ${token}`}, body:JSON.stringify({reason})
  });
  const body = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(body.message || 'Unable to permanently revoke account.');
  return body;
}
export async function restoreUserAccessOfficeV1(id: number): Promise<{message:string}> {
  const token = sessionStorage.getItem('token');
  const response = await fetch(`${API_URL}/users/${id}/restore`, {method:'PUT',headers:{Accept:'application/json',Authorization: `Bearer ${token}`}});
  const body = await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(body.message || 'Unable to restore account.');
  return body;
}
// A revoked token is rejected by the server immediately; the UI detects it on its next poll.
if (typeof window !== 'undefined') {
  let qrSessionChecking = false;
  const verifySession = async () => {
    const token = sessionStorage.getItem('token');
    if (!token || document.hidden || qrSessionChecking) return;
    qrSessionChecking = true;
    // QRPASS_LIVE_ACCOUNT_SYNC_V1: reuse the existing session check.
    const before = sessionStorage.getItem('user');
    try {
      const response = await qrStableRead(`${API_URL}/account`, {
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      });
      if (sessionStorage.getItem('token') !== token) return;
      if (response.ok) {
        const data = qrpassNormalizeAccountPhoto(await response.json());
        if (sessionStorage.getItem('token') !== token || sessionStorage.getItem('user') !== before) return;
        const previous = JSON.parse(before || 'null');
        if (!previous?.id || !data?.user?.id || String(previous.id) !== String(data.user.id) || previous.role !== data.user.role || sessionStorage.getItem('role') !== data.user.role) {
          for (const key of ['token','user','role','qrpass-active-page-v1']) sessionStorage.removeItem(key);
          window.alert('Your account session no longer matches this tab. Please sign in again.');
          window.location.reload();
          return;
        }
        // Merge account fields; keep unrelated session metadata intact.
        const updated = { ...previous, ...data.user };
        const serialized = JSON.stringify(updated);
        if (serialized !== before) {
          sessionStorage.setItem('user', serialized);
          window.dispatchEvent(new CustomEvent('qrpass-account-synced', {detail: updated}));
        }
        return;
      }
      if (response.status !== 401) return;
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      sessionStorage.removeItem('role');
      window.alert('Your account was revoked or your session expired. Please sign in again.');
      window.location.reload();
    } catch { /* Network outages do not log out the user. */ }
    finally { qrSessionChecking = false; }
  };
  window.setInterval(() => { void verifySession(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void verifySession(); });
  window.addEventListener('focus', () => { void verifySession(); });
}
// QRPASS_CLAIM_INSTALL_COMPLETE_V1
