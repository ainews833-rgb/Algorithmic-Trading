import { NextResponse } from 'next/server';
import { AnalyticsService } from '@/lib/backend/analytics/analytics-service';

export async function GET() {
  try {
    const summary = AnalyticsService.getAnalyticsSummary();
    return NextResponse.json({
      success: true,
      data: summary,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
