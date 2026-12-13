import {
  acquireGoogleWorkspaceAccessToken,
  clearWorkspaceAccessToken,
  GOOGLE_CONTACTS_SCOPES,
} from './googleWorkspaceAuth';

export interface GoogleContactItem {
  resourceName: string;
  etag?: string;
  source: 'connections' | 'other' | 'directory';
  name: string;
  email: string;
  phone: string;
  organization?: string;
  address?: string;
  note?: string;
}

export interface GoogleOwnProfileSummary {
  name: string;
  email: string;
  phone: string;
  organization: string;
  address: string;
  birthday: string;
  gender: string;
}

interface RawPerson {
  resourceName?: string;
  etag?: string;
  names?: Array<{ displayName?: string; givenName?: string; familyName?: string }>;
  emailAddresses?: Array<{ value?: string }>;
  phoneNumbers?: Array<{ value?: string; canonicalForm?: string }>;
  addresses?: Array<{ formattedValue?: string }>;
  organizations?: Array<{ name?: string; title?: string }>;
  biographies?: Array<{ value?: string }>;
  birthdays?: Array<{ text?: string; date?: { year?: number; month?: number; day?: number } }>;
  genders?: Array<{ formattedValue?: string; value?: string }>;
}

function mapRawPerson(
  person: RawPerson,
  source: GoogleContactItem['source']
): GoogleContactItem | null {
  const resourceName = person.resourceName || '';
  const name = person.names?.[0]?.displayName?.trim() || '';
  const email = person.emailAddresses?.[0]?.value?.trim() || '';
  const phone =
    person.phoneNumbers?.[0]?.value?.trim() ||
    person.phoneNumbers?.[0]?.canonicalForm?.trim() ||
    '';
  if (!name && !email && !phone) return null;

  const org = person.organizations?.[0];
  const organization = [org?.title, org?.name].filter(Boolean).join(' · ') || undefined;
  const address = person.addresses?.[0]?.formattedValue?.trim() || undefined;
  const note = person.biographies?.[0]?.value?.trim() || undefined;

  return {
    resourceName,
    etag: person.etag,
    source,
    name: name || email || phone,
    email,
    phone,
    organization,
    address,
    note,
  };
}

async function getContactsToken(forceRefresh = false): Promise<string> {
  return acquireGoogleWorkspaceAccessToken({
    scopeGroup: 'contacts',
    scopes: GOOGLE_CONTACTS_SCOPES,
    forceRefresh,
  });
}

async function peopleApiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  let token = await getContactsToken(false);
  let res = await fetch(url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401) {
    clearWorkspaceAccessToken();
    token = await getContactsToken(true);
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

export async function fetchMyGoogleProfile(): Promise<GoogleOwnProfileSummary | null> {
  const res = await peopleApiFetch(
    'https://people.googleapis.com/v1/people/me?personFields=names,emailAddresses,phoneNumbers,addresses,organizations,birthdays,genders'
  );
  if (!res.ok) return null;
  const p = (await res.json()) as RawPerson;
  const bday = p.birthdays?.[0];
  const birthday =
    bday?.text ||
    (bday?.date?.month && bday?.date?.day
      ? `${bday.date.year ? `${bday.date.year}-` : ''}${String(bday.date.month).padStart(
          2,
          '0'
        )}-${String(bday.date.day).padStart(2, '0')}`
      : '');
  return {
    name: p.names?.[0]?.displayName || '',
    email: p.emailAddresses?.[0]?.value || '',
    phone: p.phoneNumbers?.[0]?.value || '',
    organization: p.organizations?.[0]?.name || '',
    address: p.addresses?.[0]?.formattedValue || '',
    birthday,
    gender: p.genders?.[0]?.formattedValue || p.genders?.[0]?.value || '',
  };
}

export async function fetchGoogleContacts(searchQuery = ''): Promise<{
  ok: boolean;
  contacts: GoogleContactItem[];
  profile?: GoogleOwnProfileSummary | null;
  message?: string;
}> {
  try {
    const trimmed = searchQuery.trim();
    const personFields = 'names,emailAddresses,phoneNumbers,addresses,organizations,biographies';

    const [profile, connectionsRes, otherRes, directoryRes, searchRes] = await Promise.all([
      fetchMyGoogleProfile().catch(() => null),
      peopleApiFetch(
        `https://people.googleapis.com/v1/people/me/connections?personFields=${personFields}&pageSize=60&sortOrder=FIRST_NAME_ASCENDING`
      ),
      peopleApiFetch(
        'https://people.googleapis.com/v1/otherContacts?readMask=names,emailAddresses,phoneNumbers&pageSize=40'
      ).catch(() => null),
      peopleApiFetch(
        'https://people.googleapis.com/v1/people:listDirectoryPeople?readMask=names,emailAddresses,phoneNumbers,organizations&sources=DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE&pageSize=40'
      ).catch(() => null),
      trimmed
        ? peopleApiFetch(
            `https://people.googleapis.com/v1/people:searchContacts?query=${encodeURIComponent(
              trimmed
            )}&readMask=${personFields}&pageSize=30`
          ).catch(() => null)
        : Promise.resolve(null),
    ]);

    if (!connectionsRes.ok) {
      const errJson = await connectionsRes.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string'
          ? errJson.error.message
          : `HTTP ${connectionsRes.status}`;
      return {
        ok: false,
        contacts: [],
        message: `Could not load Google Contacts (${msg}).`,
      };
    }

    const merged = new Map<string, GoogleContactItem>();
    const pushList = (list: RawPerson[], source: GoogleContactItem['source']) => {
      list.forEach((raw) => {
        const mapped = mapRawPerson(raw, source);
        if (!mapped) return;
        const dedupeKey =
          mapped.resourceName ||
          `${mapped.name.toLowerCase()}|${mapped.email.toLowerCase()}|${mapped.phone}`;
        if (!merged.has(dedupeKey)) {
          merged.set(dedupeKey, mapped);
        }
      });
    };

    const connJson = (await connectionsRes.json()) as { connections?: RawPerson[] };
    pushList(connJson.connections || [], 'connections');

    if (searchRes && searchRes.ok) {
      const sJson = (await searchRes.json()) as {
        results?: Array<{ person?: RawPerson }>;
      };
      pushList(
        (sJson.results || []).map((r) => r.person).filter((p): p is RawPerson => Boolean(p)),
        'connections'
      );
    }

    if (otherRes && otherRes.ok) {
      const oJson = (await otherRes.json()) as { otherContacts?: RawPerson[] };
      pushList(oJson.otherContacts || [], 'other');
    }

    if (directoryRes && directoryRes.ok) {
      const dJson = (await directoryRes.json()) as { people?: RawPerson[] };
      pushList(dJson.people || [], 'directory');
    }

    const q = trimmed.toLowerCase();
    const allContacts = Array.from(merged.values()).filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.organization || '').toLowerCase().includes(q)
      );
    });

    return { ok: true, contacts: allContacts, profile };
  } catch (err) {
    return {
      ok: false,
      contacts: [],
      message: err instanceof Error ? err.message : 'Could not connect to Google Contacts.',
    };
  }
}

export async function createGoogleContact(input: {
  name: string;
  email?: string;
  phone?: string;
  organization?: string;
  note?: string;
}): Promise<{ ok: boolean; contact?: GoogleContactItem; message?: string }> {
  try {
    const parts = input.name.trim().split(/\s+/);
    const givenName = parts[0] || input.name.trim();
    const familyName = parts.slice(1).join(' ');

    const body: Record<string, unknown> = {
      names: [
        {
          givenName,
          ...(familyName ? { familyName } : {}),
        },
      ],
    };
    if (input.email?.trim()) {
      body.emailAddresses = [{ value: input.email.trim(), type: 'work' }];
    }
    if (input.phone?.trim()) {
      body.phoneNumbers = [{ value: input.phone.trim(), type: 'mobile' }];
    }
    if (input.organization?.trim()) {
      body.organizations = [{ name: input.organization.trim() }];
    }
    if (input.note?.trim()) {
      body.biographies = [{ value: input.note.trim(), contentType: 'TEXT_PLAIN' }];
    }

    const res = await peopleApiFetch('https://people.googleapis.com/v1/people:createContact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not create Google Contact (${msg}).` };
    }

    const raw = (await res.json()) as RawPerson;
    return {
      ok: true,
      contact: mapRawPerson(raw, 'connections') || undefined,
      message: `Saved ${input.name} to Google Contacts ✓`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to save contact to Google Contacts.',
    };
  }
}

export async function updateGoogleContact(input: {
  resourceName: string;
  etag: string;
  name: string;
  email?: string;
  phone?: string;
  note?: string;
}): Promise<{ ok: boolean; contact?: GoogleContactItem; message?: string }> {
  try {
    const parts = input.name.trim().split(/\s+/);
    const givenName = parts[0] || input.name.trim();
    const familyName = parts.slice(1).join(' ');
    const updateFields = ['names'];
    const body: Record<string, unknown> = {
      etag: input.etag,
      names: [{ givenName, ...(familyName ? { familyName } : {}) }],
    };
    if (input.email?.trim()) {
      updateFields.push('emailAddresses');
      body.emailAddresses = [{ value: input.email.trim(), type: 'work' }];
    }
    if (input.phone?.trim()) {
      updateFields.push('phoneNumbers');
      body.phoneNumbers = [{ value: input.phone.trim(), type: 'mobile' }];
    }
    if (input.note?.trim()) {
      updateFields.push('biographies');
      body.biographies = [{ value: input.note.trim(), contentType: 'TEXT_PLAIN' }];
    }

    const res = await peopleApiFetch(
      `https://people.googleapis.com/v1/${input.resourceName}:updateContact?updatePersonFields=${updateFields.join(
        ','
      )}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not update Google Contact (${msg}).` };
    }
    const raw = (await res.json()) as RawPerson;
    return {
      ok: true,
      contact: mapRawPerson(raw, 'connections') || undefined,
      message: `Updated ${input.name} in Google Contacts ✓`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to update Google Contact.',
    };
  }
}

export async function deleteGoogleContact(resourceName: string): Promise<{
  ok: boolean;
  message?: string;
}> {
  try {
    const res = await peopleApiFetch(
      `https://people.googleapis.com/v1/${resourceName}:deleteContact`,
      { method: 'DELETE' }
    );
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        typeof errJson?.error?.message === 'string' ? errJson.error.message : `HTTP ${res.status}`;
      return { ok: false, message: `Could not delete Google Contact (${msg}).` };
    }
    return { ok: true, message: 'Removed contact from Google Contacts ✓' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Failed to delete Google Contact.',
    };
  }
}
