import { AnalyticsSummary, TradeJournalEntry } from '@/lib/types/trading';
import { tradingStore } from '@/lib/backend/database/store';

export class AnalyticsService {
  public static getAnalyticsSummary(): AnalyticsSummary {
    const journal = tradingStore.tradeJournal;

    if (journal.length === 0) {
      return {
        totalTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
        breakevenTrades: 0,
        winRate: 0,
        averageWin: 0,
        averageLoss: 0,
        profitFactor: 0,
        maxDrawdown: 0,
        maxDrawdownPercent: 0,
        expectancy: 0,
        averageR: 0,
        totalGrossPnL: 0,
        totalCharges: 0,
        totalNetPnL: 0,
        currentStreak: 0,
        bestTrade: 0,
        worstTrade: 0,
        dailyPnLHistory: [],
        strategyPerformance: [],
        symbolPerformance: [],
      };
    }

    const winning = journal.filter((t) => t.netPnL > 0);
    const losing = journal.filter((t) => t.netPnL < 0);
    const breakeven = journal.filter((t) => t.netPnL === 0);

    const totalTrades = journal.length;
    const winRate = Number(((winning.length / totalTrades) * 100).toFixed(1));

    const totalWinAmount = winning.reduce((acc, t) => acc + t.netPnL, 0);
    const totalLossAmount = Math.abs(losing.reduce((acc, t) => acc + t.netPnL, 0));

    const averageWin = winning.length > 0 ? Number((totalWinAmount / winning.length).toFixed(2)) : 0;
    const averageLoss = losing.length > 0 ? Number((totalLossAmount / losing.length).toFixed(2)) : 0;

    const profitFactor = totalLossAmount > 0 ? Number((totalWinAmount / totalLossAmount).toFixed(2)) : totalWinAmount > 0 ? 99.9 : 1.0;

    const winProbability = winning.length / totalTrades;
    const lossProbability = losing.length / totalTrades;
    const expectancy = Number((winProbability * averageWin - lossProbability * averageLoss).toFixed(2));

    const validRTrades = journal.filter((t) => t.rMultiple !== undefined);
    const averageR = validRTrades.length > 0 ? Number((validRTrades.reduce((acc, t) => acc + t.rMultiple, 0) / validRTrades.length).toFixed(2)) : 0;

    const totalGrossPnL = Number(journal.reduce((acc, t) => acc + t.grossPnL, 0).toFixed(2));
    const totalCharges = Number(journal.reduce((acc, t) => acc + t.charges, 0).toFixed(2));
    const totalNetPnL = Number((totalGrossPnL - totalCharges).toFixed(2));

    const bestTrade = Math.max(...journal.map((t) => t.netPnL));
    const worstTrade = Math.min(...journal.map((t) => t.netPnL));

    // Daily P&L and Cumulative Curve Calculation (chronological order)
    const sortedChronological = [...journal].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const dailyMap: Record<string, { pnl: number; trades: number }> = {};

    for (const t of sortedChronological) {
      if (!dailyMap[t.date]) {
        dailyMap[t.date] = { pnl: 0, trades: 0 };
      }
      dailyMap[t.date].pnl += t.netPnL;
      dailyMap[t.date].trades += 1;
    }

    let runningCumPnL = 0;
    let peakCumulative = 0;
    let maxDrawdown = 0;

    const dailyPnLHistory = Object.entries(dailyMap).map(([date, val]) => {
      runningCumPnL += val.pnl;
      peakCumulative = Math.max(peakCumulative, runningCumPnL);
      const dd = peakCumulative - runningCumPnL;
      maxDrawdown = Math.max(maxDrawdown, dd);

      return {
        date,
        pnl: Number(val.pnl.toFixed(2)),
        cumulativePnL: Number(runningCumPnL.toFixed(2)),
        trades: val.trades,
      };
    });

    const initialCapital = tradingStore.riskConfig.totalTradingCapital;
    const maxDrawdownPercent = Number(((maxDrawdown / initialCapital) * 100).toFixed(2));

    // Strategy Performance Breakdown
    const stratMap: Record<string, { trades: number; wins: number; pnl: number; grossProfit: number; grossLoss: number }> = {};
    for (const t of journal) {
      const sName = t.strategy || 'Unassigned';
      if (!stratMap[sName]) {
        stratMap[sName] = { trades: 0, wins: 0, pnl: 0, grossProfit: 0, grossLoss: 0 };
      }
      stratMap[sName].trades += 1;
      stratMap[sName].pnl += t.netPnL;
      if (t.netPnL > 0) {
        stratMap[sName].wins += 1;
        stratMap[sName].grossProfit += t.netPnL;
      } else {
        stratMap[sName].grossLoss += Math.abs(t.netPnL);
      }
    }

    const strategyPerformance = Object.entries(stratMap).map(([strategy, stat]) => ({
      strategy,
      trades: stat.trades,
      winRate: Number(((stat.wins / stat.trades) * 100).toFixed(1)),
      pnl: Number(stat.pnl.toFixed(2)),
      profitFactor: stat.grossLoss > 0 ? Number((stat.grossProfit / stat.grossLoss).toFixed(2)) : 99.9,
    }));

    // Symbol Performance Breakdown
    const symbolMap: Record<string, { trades: number; wins: number; pnl: number }> = {};
    for (const t of journal) {
      const sym = t.symbol;
      if (!symbolMap[sym]) {
        symbolMap[sym] = { trades: 0, wins: 0, pnl: 0 };
      }
      symbolMap[sym].trades += 1;
      symbolMap[sym].pnl += t.netPnL;
      if (t.netPnL > 0) symbolMap[sym].wins += 1;
    }

    const symbolPerformance = Object.entries(symbolMap).map(([symbol, stat]) => ({
      symbol,
      trades: stat.trades,
      winRate: Number(((stat.wins / stat.trades) * 100).toFixed(1)),
      pnl: Number(stat.pnl.toFixed(2)),
    }));

    // Current win/loss streak
    let currentStreak = 0;
    if (journal.length > 0) {
      const firstSign = journal[0].netPnL >= 0 ? 1 : -1;
      for (const t of journal) {
        const sign = t.netPnL >= 0 ? 1 : -1;
        if (sign === firstSign) currentStreak += firstSign;
        else break;
      }
    }

    return {
      totalTrades,
      winningTrades: winning.length,
      losingTrades: losing.length,
      breakevenTrades: breakeven.length,
      winRate,
      averageWin,
      averageLoss,
      profitFactor,
      maxDrawdown: Number(maxDrawdown.toFixed(2)),
      maxDrawdownPercent,
      expectancy,
      averageR,
      totalGrossPnL,
      totalCharges,
      totalNetPnL,
      currentStreak,
      bestTrade: Number(bestTrade.toFixed(2)),
      worstTrade: Number(worstTrade.toFixed(2)),
      dailyPnLHistory,
      strategyPerformance,
      symbolPerformance,
    };
  }
}
