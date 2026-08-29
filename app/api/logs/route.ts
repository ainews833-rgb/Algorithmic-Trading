import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/backend/utils/logger';
import { LogCategory, LogLevel } from '@/lib/types/trading';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category') as LogCategory | undefined;
    const level = searchParams.get('level') as LogLevel | undefined;
    const search = searchParams.get('search') || undefined;
    const limit = Number(searchParams.get('limit') || 200);

    const logs = logger.getLogs({ category, level, search, limit });

    return NextResponse.json({
      success: true,
      data: logs,
      totalCount: logs.length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    logger.clear();
    return NextResponse.json({ success: true, message: 'Logs cleared successfully' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
