import { NextRequest, NextResponse } from 'next/server';
import { tradingStore } from '@/lib/backend/database/store';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const symbol = searchParams.get('symbol');
    const strategy = searchParams.get('strategy');
    const status = searchParams.get('status');

    let entries = [...tradingStore.tradeJournal];

    if (symbol) {
      entries = entries.filter((e) => e.symbol.toLowerCase() === symbol.toLowerCase());
    }
    if (strategy) {
      entries = entries.filter((e) => e.strategy.toLowerCase() === strategy.toLowerCase());
    }
    if (status) {
      entries = entries.filter((e) => e.status.toLowerCase() === status.toLowerCase());
    }

    return NextResponse.json({
      success: true,
      data: entries,
      totalCount: entries.length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { tradeId, notes, tags } = body;

    const entry = tradingStore.tradeJournal.find((t) => t.tradeId === tradeId);
    if (!entry) {
      return NextResponse.json({ success: false, error: 'Trade entry not found' }, { status: 404 });
    }

    if (notes !== undefined) entry.notes = notes;
    if (tags !== undefined) entry.tags = tags;

    return NextResponse.json({
      success: true,
      message: 'Trade journal notes and tags updated',
      entry,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
