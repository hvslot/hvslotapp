import {
  acquireGoogleWorkspaceAccessToken,
  clearWorkspaceAccessToken,
  GOOGLE_FORMS_SCOPES,
} from './googleWorkspaceAuth';

export type GoogleFormQuestionKind = 'short_text' | 'paragraph' | 'multiple_choice';

export interface GoogleFormQuestionDraft {
  id: string;
  title: string;
  kind: GoogleFormQuestionKind;
  required: boolean;
  options?: string[];
}

export interface GoogleFormSummary {
  id: string;
  name: string;
  webViewLink?: string;
  modifiedTime?: string;
}

export interface GoogleFormQuestionItem {
  itemId: string;
  questionId: string;
  title: string;
  required: boolean;
  kind: string;
}

export interface GoogleFormDetails {
  formId: string;
  title: string;
  description: string;
  responderUri: string;
  editUrl: string;
  items: GoogleFormQuestionItem[];
}

export interface GoogleFormResponseRow {
  responseId: string;
  createTime: string;
  lastSubmittedTime: string;
  respondentEmail?: string;
  answers: Array<{
    questionId: string;
    questionTitle: string;
    value: string;
  }>;
}

export interface GoogleFormPresetTemplate {
  id: string;
  label: string;
  title: string;
  description: string;
  questions: GoogleFormQuestionDraft[];
}

interface FormsApiItem {
  itemId?: string;
  title?: string;
  questionItem?: {
    question?: {
      questionId?: string;
      required?: boolean;
      textQuestion?: { paragraph?: boolean };
      choiceQuestion?: { type?: string };
      scaleQuestion?: Record<string, unknown>;
      dateQuestion?: Record<string, unknown>;
      timeQuestion?: Record<string, unknown>;
    };
  };
}

interface FormsApiResponseItem {
  responseId?: string;
  createTime?: string;
  lastSubmittedTime?: string;
  respondentEmail?: string;
  answers?: Record<
    string,
    {
      questionId?: string;
      textAnswers?: {
        answers?: Array<{ value?: string }>;
      };
    }
  >;
}

async function getFormsToken(forceRefresh = false): Promise<string> {
  return acquireGoogleWorkspaceAccessToken({
    scopeGroup: 'forms',
    scopes: GOOGLE_FORMS_SCOPES,
    forceRefresh,
  });
}

async function formsApiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  let token = await getFormsToken(false);
  let res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    token = await getFormsToken(true);
    res = await fetch(url, {
      ...init,
      headers: {
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
  }
  return res;
}

function buildCreateItemRequest(q: GoogleFormQuestionDraft, index: number) {
  const cleanTitle = q.title.trim() || `Question ${index + 1}`;
  if (q.kind === 'multiple_choice') {
    const cleanOptions = (q.options || [])
      .map((opt) => opt.trim())
      .filter(Boolean);
    const finalOptions = cleanOptions.length > 0 ? cleanOptions : ['Option 1', 'Option 2'];
    return {
      createItem: {
        item: {
          title: cleanTitle,
          questionItem: {
            question: {
              required: q.required,
              choiceQuestion: {
                type: 'RADIO',
                options: finalOptions.map((value) => ({ value })),
              },
            },
          },
        },
        location: { index },
      },
    };
  }

  return {
    createItem: {
      item: {
        title: cleanTitle,
        questionItem: {
          question: {
            required: q.required,
            textQuestion: {
              paragraph: q.kind === 'paragraph',
            },
          },
        },
      },
      location: { index },
    },
  };
}

export async function listGoogleForms(searchQuery = ''): Promise<{
  ok: boolean;
  files: GoogleFormSummary[];
  message?: string;
}> {
  try {
    const escaped = searchQuery.trim().replace(/['\\]/g, '');
    const qParts = ["mimeType='application/vnd.google-apps.form'", 'trashed=false'];
    if (escaped) {
      qParts.push(`name contains '${escaped}'`);
    }
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      qParts.join(' and ')
    )}&fields=files(id,name,webViewLink,modifiedTime)&orderBy=modifiedTime desc&pageSize=20`;

    const res = await formsApiFetch(url);
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, files: [], message: `Could not list Google Forms (${msg}).` };
    }
    const json = (await res.json()) as { files?: GoogleFormSummary[] };
    return { ok: true, files: json.files || [] };
  } catch (err) {
    return {
      ok: false,
      files: [],
      message: err instanceof Error ? err.message : 'Could not load Google Forms.',
    };
  }
}

export async function getGoogleFormDetails(formId: string): Promise<{
  ok: boolean;
  details?: GoogleFormDetails;
  message?: string;
}> {
  try {
    const safeFormId = encodeURIComponent(formId.trim());
    if (!safeFormId) {
      return { ok: false, message: 'Invalid Google Form ID.' };
    }
    const res = await formsApiFetch(`https://forms.googleapis.com/v1/forms/${safeFormId}`);
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not read Google Form (${msg}).` };
    }
    const data = (await res.json()) as {
      formId?: string;
      info?: { title?: string; description?: string };
      responderUri?: string;
      items?: FormsApiItem[];
    };
    const resolvedId = data.formId || formId.trim();
    const items: GoogleFormQuestionItem[] = (data.items || [])
      .filter((it) => Boolean(it.questionItem?.question))
      .map((it, idx) => {
        const q = it.questionItem!.question!;
        let kind = 'Text';
        if (q.choiceQuestion) kind = 'Multiple Choice';
        else if (q.textQuestion?.paragraph) kind = 'Paragraph';
        else if (q.textQuestion) kind = 'Short Answer';
        else if (q.scaleQuestion) kind = 'Linear Scale';
        else if (q.dateQuestion) kind = 'Date';
        else if (q.timeQuestion) kind = 'Time';
        return {
          itemId: it.itemId || `item_${idx}`,
          questionId: q.questionId || `q_${idx}`,
          title: it.title || `Question ${idx + 1}`,
          required: Boolean(q.required),
          kind,
        };
      });

    return {
      ok: true,
      details: {
        formId: resolvedId,
        title: data.info?.title || 'Untitled Form',
        description: data.info?.description || '',
        responderUri:
          data.responderUri ||
          `https://docs.google.com/forms/d/${encodeURIComponent(resolvedId)}/viewform`,
        editUrl: `https://docs.google.com/forms/d/${encodeURIComponent(resolvedId)}/edit`,
        items,
      },
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Could not inspect Google Form.',
    };
  }
}

export async function getGoogleFormResponses(
  formId: string,
  questionItems: GoogleFormQuestionItem[]
): Promise<{
  ok: boolean;
  responses: GoogleFormResponseRow[];
  message?: string;
}> {
  try {
    const safeFormId = encodeURIComponent(formId.trim());
    if (!safeFormId) {
      return { ok: false, responses: [], message: 'Invalid Google Form ID.' };
    }
    const res = await formsApiFetch(
      `https://forms.googleapis.com/v1/forms/${safeFormId}/responses`
    );
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, responses: [], message: `Could not load form responses (${msg}).` };
    }
    const data = (await res.json()) as { responses?: FormsApiResponseItem[] };
    const titleById = new Map(questionItems.map((q) => [q.questionId, q.title]));
    const rows: GoogleFormResponseRow[] = (data.responses || []).map((r, idx) => {
      const answerEntries = Object.entries(r.answers || {}).map(([qId, ans]) => {
        const resolvedQId = ans.questionId || qId;
        const vals = (ans.textAnswers?.answers || [])
          .map((a) => String(a.value || '').trim())
          .filter(Boolean);
        return {
          questionId: resolvedQId,
          questionTitle: titleById.get(resolvedQId) || `Question (${resolvedQId})`,
          value: vals.join(', ') || '—',
        };
      });
      return {
        responseId: r.responseId || `resp_${idx}`,
        createTime: r.createTime || '',
        lastSubmittedTime: r.lastSubmittedTime || r.createTime || '',
        respondentEmail: r.respondentEmail || undefined,
        answers: answerEntries,
      };
    });
    rows.sort((a, b) => b.lastSubmittedTime.localeCompare(a.lastSubmittedTime));
    return { ok: true, responses: rows };
  } catch (err) {
    return {
      ok: false,
      responses: [],
      message: err instanceof Error ? err.message : 'Failed to load form responses.',
    };
  }
}

export async function createGoogleFormWithQuestions(params: {
  title: string;
  description: string;
  questions: GoogleFormQuestionDraft[];
}): Promise<{
  ok: boolean;
  formId?: string;
  title?: string;
  editUrl?: string;
  responderUri?: string;
  message?: string;
}> {
  try {
    const cleanTitle = params.title.trim() || 'HVSlot Guest Form';
    const createRes = await formsApiFetch('https://forms.googleapis.com/v1/forms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        info: {
          title: cleanTitle,
          documentTitle: cleanTitle,
        },
      }),
    });

    if (!createRes.ok) {
      const errJson = await createRes.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string'
          ? errJson.error.message
          : `HTTP ${createRes.status}`;
      return { ok: false, message: `Could not create Google Form (${msg}).` };
    }

    const created = (await createRes.json()) as {
      formId?: string;
      responderUri?: string;
      info?: { title?: string };
    };
    const formId = created.formId;
    if (!formId) {
      return { ok: false, message: 'Google Forms did not return a form ID.' };
    }

    const safeFormId = encodeURIComponent(formId.trim());
    const editUrl = `https://docs.google.com/forms/d/${safeFormId}/edit`;
    const responderUri =
      created.responderUri || `https://docs.google.com/forms/d/${safeFormId}/viewform`;

    const requests: unknown[] = [];
    if (params.description.trim()) {
      requests.push({
        updateFormInfo: {
          info: { description: params.description.trim() },
          updateMask: 'description',
        },
      });
    }

    params.questions.forEach((q, idx) => {
      if (q.title.trim()) {
        requests.push(buildCreateItemRequest(q, idx));
      }
    });

    if (requests.length > 0) {
      const batchRes = await formsApiFetch(
        `https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ requests }),
        }
      );
      if (!batchRes.ok) {
        const errJson = await batchRes.json().catch(() => ({}));
        const msg =
          typeof errJson?.error?.message === 'string'
            ? errJson.error.message
            : `HTTP ${batchRes.status}`;
        return {
          ok: false,
          formId,
          editUrl,
          responderUri,
          message: `Form created, but adding questions failed (${msg}).`,
        };
      }
    }

    return {
      ok: true,
      formId,
      title: created.info?.title || cleanTitle,
      editUrl,
      responderUri,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to create Google Form.',
    };
  }
}

export async function addQuestionToGoogleForm(params: {
  formId: string;
  question: GoogleFormQuestionDraft;
  insertIndex: number;
}): Promise<{ ok: boolean; message?: string }> {
  try {
    const safeFormId = encodeURIComponent(params.formId.trim());
    if (!safeFormId) {
      return { ok: false, message: 'Invalid Google Form ID.' };
    }
    const batchRes = await formsApiFetch(
      `https://forms.googleapis.com/v1/forms/${safeFormId}:batchUpdate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [buildCreateItemRequest(params.question, Math.max(0, params.insertIndex))],
        }),
      }
    );
    if (!batchRes.ok) {
      const errJson = await batchRes.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string'
          ? errJson.error.message
          : `HTTP ${batchRes.status}`;
      return { ok: false, message: `Could not add question to Google Form (${msg}).` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to add question to Google Form.',
    };
  }
}

export async function trashGoogleForm(formId: string): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    const safeFormId = encodeURIComponent(formId.trim());
    const res = await formsApiFetch(
      `https://www.googleapis.com/drive/v3/files/${safeFormId}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trashed: true }),
      }
    );
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not move form to Drive Trash (${msg}).` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to move Google Form to Trash.',
    };
  }
}

export function buildBrandFormPresets(
  businessName: string,
  brandSlug: string
): GoogleFormPresetTemplate[] {
  return [
    {
      id: 'guest_feedback',
      label: 'Guest Feedback Survey',
      title: `${businessName} — Guest Experience Survey`,
      description: `Thank you for visiting ${businessName} (${brandSlug}.hvslot.com). Share a quick 30-second rating so our team can keep improving.`,
      questions: [
        {
          id: 'q1',
          title: 'How would you rate your overall experience?',
          kind: 'multiple_choice',
          required: true,
          options: ['5 - Outstanding', '4 - Great', '3 - Good', '2 - Fair', '1 - Needs Improvement'],
        },
        {
          id: 'q2',
          title: 'Your Name (Optional)',
          kind: 'short_text',
          required: false,
        },
        {
          id: 'q3',
          title: 'Booking Reference Code (e.g. HVS-123456, optional)',
          kind: 'short_text',
          required: false,
        },
        {
          id: 'q4',
          title: 'What stood out or how can we make your next visit even better?',
          kind: 'paragraph',
          required: false,
        },
      ],
    },
    {
      id: 'custom_intake',
      label: 'Custom Inquiry / Intake Form',
      title: `${businessName} — Custom Request & Consultation Form`,
      description: `Submit custom service requests, group bookings, or special pre-order inquiries for ${businessName} (${brandSlug}.hvslot.com).`,
      questions: [
        {
          id: 'i1',
          title: 'Full Name',
          kind: 'short_text',
          required: true,
        },
        {
          id: 'i2',
          title: 'WhatsApp / Phone Number or Email',
          kind: 'short_text',
          required: true,
        },
        {
          id: 'i3',
          title: 'Preferred Contact Channel',
          kind: 'multiple_choice',
          required: true,
          options: ['WhatsApp', 'Zalo', 'Phone Call', 'Email'],
        },
        {
          id: 'i4',
          title: 'Request Details (Preferred Dates, Quantity, or Special Notes)',
          kind: 'paragraph',
          required: true,
        },
      ],
    },
  ];
}

export function buildAdminFormPresets(): GoogleFormPresetTemplate[] {
  return [
    {
      id: 'partner_onboarding',
      label: 'Partner Brand Onboarding',
      title: 'HVSlot Partner Storefront Onboarding Form',
      description:
        'Apply for your dedicated [brand].hvslot.com booking and pre-order storefront with zero upfront setup fee.',
      questions: [
        {
          id: 'p1',
          title: 'Business Name',
          kind: 'short_text',
          required: true,
        },
        {
          id: 'p2',
          title: 'Desired HVSlot Subdomain (e.g., mybrand.hvslot.com)',
          kind: 'short_text',
          required: true,
        },
        {
          id: 'p3',
          title: 'Business Category',
          kind: 'multiple_choice',
          required: true,
          options: [
            'Spa & Wellness',
            'Restaurant & Dining',
            'Curated Goods / Pre-Order',
            'Salon & Beauty',
            'Other Service',
          ],
        },
        {
          id: 'p4',
          title: 'Owner Work Email & WhatsApp Number',
          kind: 'short_text',
          required: true,
        },
        {
          id: 'p5',
          title: 'Operating Hours, Location & Top Services/Products',
          kind: 'paragraph',
          required: false,
        },
      ],
    },
  ];
}
