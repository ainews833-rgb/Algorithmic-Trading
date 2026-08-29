import { NextResponse } from 'next/server';
import { DhanService } from '@/lib/backend/broker/dhan-service';

export async function GET() {
  try {
    const health = await DhanService.testConnection();
    return NextResponse.json({
      success: true,
      data: health,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
