import { NextResponse } from 'next/server';
import { getStaffSession } from '@/lib/auth';

export async function GET() {
  const session = await getStaffSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 200 });
  }
  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.userId,
      email: session.email,
      name: session.name,
      role: session.role,
      locationId: session.locationId,
      locationSlug: session.locationSlug,
      locationName: session.locationName,
    },
  });
}
