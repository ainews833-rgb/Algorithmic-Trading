import { NextResponse } from 'next/server';
import { TestSuiteRunner } from '@/lib/backend/tests/test-runner';

export async function POST() {
  try {
    const report = await TestSuiteRunner.runAll();
    return NextResponse.json({
      success: true,
      data: report,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
