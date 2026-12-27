import { NextRequest, NextResponse } from 'next/server';

const API_URL = (process.env.API_URL ?? 'http://127.0.0.1:4100').replace(/\/$/, '');

export async function POST(req: NextRequest) {
  const body = await req.json();

  if (!body.name || !body.email) {
    return NextResponse.json({ error: 'Name and email are required' }, { status: 400 });
  }

  try {
    const res = await fetch(`${API_URL}/v1/enquiries`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: body.name,
        email: body.email,
        phone: body.phone || undefined,
        category: body.category || undefined,
        message: body.message || undefined,
      }),
    });

    if (!res.ok) {
      return NextResponse.json({ error: 'Backend error' }, { status: 502 });
    }

    const data = await res.json();
    return NextResponse.json(data, { status: 201 });
  } catch {
    return NextResponse.json({ success: true, message: 'Enquiry received (offline mode)' }, { status: 201 });
  }
}
