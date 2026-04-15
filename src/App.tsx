/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from "recharts";
import { 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  PieChart, 
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  Minus
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface Holding {
  name: string;
  weight: number;
  change?: number; // Mock change for demonstration
  isNew?: boolean;
}

interface FundData {
  fundName: string;
  date: string;
  holdings: Holding[];
  removedHoldings?: { name: string; weight: number; isRemoved: boolean }[];
  isMock?: boolean;
  source?: string;
}

export default function App() {
  const [data, setData] = useState<FundData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchData = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/holdings");
      if (!response.ok) throw new Error("Failed to fetch data");
      const result = await response.json();
      
      // Add mock changes for "daily change" visualization
      const holdingsWithChanges = result.holdings.map((h: Holding) => ({
        ...h,
        change: (Math.random() * 0.4 - 0.2).toFixed(2) // Random change between -0.2% and 0.2%
      }));

      setData({ ...result, holdings: holdingsWithChanges });
      setError(null);
    } catch (err) {
      setError("無法取得資料，請稍後再試。");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 gap-4">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
        >
          <RefreshCw className="w-10 h-10 text-blue-600" />
        </motion.div>
        <p className="text-slate-500 font-medium animate-pulse">正在載入持股資料...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 p-4">
        <Card className="max-w-md w-full border-red-100 shadow-lg">
          <CardHeader className="text-center">
            <CardTitle className="text-red-600">發生錯誤</CardTitle>
            <CardDescription>{error || "未知錯誤"}</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <button 
              onClick={fetchData}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" /> 重試
            </button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const top10 = data.holdings.slice(0, 10);
  const totalWeight = data.holdings.reduce((sum, h) => sum + h.weight, 0);
  const newCount = data.holdings.filter(h => h.isNew).length;
  const removedCount = (data.removedHoldings || []).length;

  const filteredHoldings = data.holdings.filter(h => 
    h.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary selection:text-background">
      <div className="max-w-[1024px] mx-auto min-h-screen flex flex-col">
        {/* Header */}
        <header className="h-[100px] border-b-2 border-primary flex items-center px-10 justify-between bg-background/50 backdrop-blur-sm sticky top-0 z-50">
          <div className="etf-info">
            <h1 className="text-[28px] tracking-tight font-extrabold uppercase leading-none">
              {data.fundName.split(" ")[0]} <span className="text-primary/60">{data.fundName.split(" ")[1]}</span>
            </h1>
            <p className="font-serif italic text-sm opacity-60 mt-1">
              ETF Daily Holdings Analysis • {data.fundName}
            </p>
          </div>
          <div className="market-status flex flex-col items-end gap-2">
            <div className="font-mono text-xs bg-primary text-background px-2 py-1">
              UPDATED: {data.date.replace(/\//g, ".")}
            </div>
            <button 
              onClick={fetchData}
              className="p-1 hover:bg-primary hover:text-background transition-colors rounded-sm"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        <main className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_320px]">
          {/* Data Section */}
          <section className="border-r border-primary flex flex-col bg-white/5">
            <div className="grid grid-cols-[60px_1.5fr_1fr_1fr] px-5 py-3 border-b border-primary bg-primary/5">
              <div className="font-serif italic text-[11px] opacity-60 uppercase tracking-wider">Rank</div>
              <div className="font-serif italic text-[11px] opacity-60 uppercase tracking-wider">Stock Name</div>
              <div className="font-serif italic text-[11px] opacity-60 uppercase tracking-wider text-right">Weight %</div>
              <div className="font-serif italic text-[11px] opacity-60 uppercase tracking-wider text-right">Change</div>
            </div>

            <div className="flex-1 overflow-auto max-h-[calc(100vh-200px)]">
              <div className="px-4 py-2 border-b border-primary/10 bg-primary/5">
                <div className="relative">
                  <RefreshCw className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-primary/40" />
                  <input
                    type="text"
                    placeholder="SEARCH HOLDINGS..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-transparent border-none pl-7 pr-4 py-1 text-[10px] font-mono focus:ring-0 placeholder:text-primary/20 uppercase tracking-widest"
                  />
                </div>
              </div>

              <AnimatePresence mode="popLayout">
                {filteredHoldings.length > 0 ? (
                  filteredHoldings.map((holding, index) => {
                    const change = parseFloat(holding.change || "0");
                    return (
                      <motion.div
                        key={`${holding.name}-${index}`}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ delay: index * 0.01 }}
                        className="grid grid-cols-[60px_1.5fr_1fr_1fr] px-5 py-4 border-b border-primary/10 hover:bg-primary/5 transition-colors group cursor-default"
                      >
                        <div className="font-mono text-sm opacity-40 group-hover:opacity-100 transition-opacity">
                          {(index + 1).toString().padStart(2, '0')}
                        </div>
                        <div className="font-bold text-[15px] tracking-tight flex items-center gap-2">
                          {holding.name}
                          {holding.isNew && (
                            <Badge variant="outline" className="h-4 px-1 text-[8px] font-mono border-positive text-positive bg-positive/5 animate-pulse">
                              NEW
                            </Badge>
                          )}
                        </div>
                        <div className="font-mono text-sm text-right">
                          {holding.weight.toFixed(2)}%
                        </div>
                        <div className={`font-mono text-sm text-right flex items-center justify-end gap-1.5 ${
                          change > 0 ? "text-positive" : change < 0 ? "text-negative" : "opacity-40"
                        }`}>
                          {change > 0 ? (
                            <ArrowUpRight className="w-3.5 h-3.5 stroke-[2.5px]" />
                          ) : change < 0 ? (
                            <ArrowDownRight className="w-3.5 h-3.5 stroke-[2.5px]" />
                          ) : (
                            <Minus className="w-3.5 h-3.5 opacity-20" />
                          )}
                          <span className="font-bold">
                            {change > 0 ? "+" : ""}{change.toFixed(2)}%
                          </span>
                        </div>
                      </motion.div>
                    );
                  })
                ) : (
                  <div className="p-10 text-center font-serif italic opacity-40">
                    No matching constituents found.
                  </div>
                )}
              </AnimatePresence>

              {/* 移出持股區塊 */}
              {(data.removedHoldings || []).length > 0 && (
                <div className="px-5 py-4 border-t-2 border-dashed border-red-200 bg-red-50/50">
                  <div className="font-mono text-[10px] text-red-400 uppercase tracking-widest mb-3">今日移出持股</div>
                  {(data.removedHoldings || []).map((h, i) => (
                    <div key={i} className="flex items-center justify-between py-2 border-b border-red-100 last:border-0">
                      <span className="font-bold text-[14px] text-red-600 line-through opacity-70">{h.name}</span>
                      <span className="font-mono text-[10px] bg-red-100 text-red-500 px-2 py-0.5 rounded">REMOVED</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Sidebar */}
          <aside className="p-8 flex flex-col gap-8 bg-primary/[0.02]">
            <div className="stat-card pb-5 border-b border-dashed border-primary">
              <span className="font-serif italic text-xs mb-2 block opacity-60">Top 10 Concentration</span>
              <div className="text-[32px] font-bold font-mono tracking-tighter">
                {top10.reduce((sum, h) => sum + h.weight, 0).toFixed(2)}%
              </div>
              <div className="h-2 bg-primary/10 mt-3 relative overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${top10.reduce((sum, h) => sum + h.weight, 0)}%` }}
                  className="h-full bg-primary" 
                />
              </div>
            </div>

            <div className="stat-card pb-5 border-b border-dashed border-primary">
              <span className="font-serif italic text-xs mb-2 block opacity-60">Total Constituents</span>
              <div className="text-[32px] font-bold font-mono tracking-tighter">
                {data.holdings.length}
              </div>
              <div className="text-[10px] font-mono opacity-40 mt-1 uppercase tracking-wider">
                Pure Taiwan Equity Play
              </div>
            </div>

            <div className="stat-card pb-5 border-b border-dashed border-primary">
              <span className="font-serif italic text-xs mb-2 block opacity-60">Total Weight Scanned</span>
              <div className="text-[32px] font-bold font-mono tracking-tighter">
                {totalWeight.toFixed(2)}%
              </div>
              <div className="text-[10px] font-mono opacity-40 mt-1 uppercase tracking-wider">
                Cumulative Exposure
              </div>
            </div>

            <div className="mt-auto space-y-6">
              <div className="p-4 border border-primary/20 bg-primary/5">
                <span className="font-serif italic text-[10px] opacity-60 block mb-2 uppercase tracking-widest">Weight Distribution</span>
                <div className="h-[120px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={top10.slice(0, 5)}>
                      <Bar dataKey="weight" fill="var(--color-primary)" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="font-mono text-[10px] opacity-40 leading-relaxed uppercase tracking-widest">
                REF: EZMONEY DATA FEED<br />
                SOURCE: FUNDCODE_49YTW<br />
                © 2024 ANALYTICS DEPT.
              </div>
            </div>
          </aside>
        </main>
      </div>
    </div>
  );
}
