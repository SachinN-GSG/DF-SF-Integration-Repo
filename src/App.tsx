import React, { useState, useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";
import { 
  MessageSquare, 
  User, 
  Lightbulb, 
  FileText, 
  Settings, 
  Send, 
  Phone, 
  Video, 
  MoreVertical,
  ChevronRight,
  Search,
  Layout,
  BookOpen,
  Zap,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Clock,
  ExternalLink,
  Info
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Button } from "../components/ui/button";
import { ScrollArea } from "../components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Badge } from "../components/ui/badge";
import { Separator } from "../components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../components/ui/tooltip";
import { motion, AnimatePresence } from "motion/react";
import { getAgentAssist, getConversationSummary } from "./lib/gemini";

// Types
interface Message {
  id: string;
  role: "agent" | "customer" | "system";
  content: string;
  timestamp: string;
}

interface AssistData {
  recommendedResponse: string;
  knowledgeBase: string;
  suggestedAction: string;
}

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [assist, setAssist] = useState<AssistData | null>(null);
  const [summary, setSummary] = useState<string>("");
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isAssisting, setIsAssisting] = useState(false);
  const [activeTab, setActiveTab] = useState("console");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<{
    salesforce: { connected: boolean; user: string | null; error?: string | null };
    gcp: { connected: boolean; projectId: string | null; agentId: string | null };
  } | null>(null);
  
  const socketRef = useRef<Socket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Initialize Socket
  useEffect(() => {
    socketRef.current = io();
    const socket = socketRef.current;

    socket.emit("join_room", "demo-room");

    socket.on("receive_message", (msg: Message) => {
      setMessages(prev => [...prev, msg]);
    });

    socket.on("agent_assist_suggestions", (data: any) => {
      // Mapping real CCAI structure to our UI
      const suggestion = data.humanAgentSuggestionResults?.[0]?.suggestion;
      if (suggestion) {
        setAssist({
          recommendedResponse: suggestion.faqAnswers?.[0]?.answer || "I'm looking into that for you.",
          knowledgeBase: suggestion.articles?.[0]?.title || "General Support Guide",
          suggestedAction: "Review customer history"
        });
      }
    });

    socket.on("agent_assist_fallback", (data: { content: string }) => {
      handleAgentAssist();
    });

    socket.on("error", (err: any) => {
      console.error("Socket Error:", err);
      setError(err.message || "An unexpected error occurred.");
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Check System Status
  useEffect(() => {
    fetch("/api/status")
      .then(res => res.json())
      .then(data => setStatus(data))
      .catch(err => console.error("Status check failed:", err));
  }, []);

  // Auto-scroll chat
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Trigger Agent Assist when messages change
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.role === "customer") {
      handleAgentAssist();
    }
  }, [messages]);

  const handleSendMessage = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim()) return;

    const msg: Message = {
      id: Date.now().toString(),
      role: "agent",
      content: input,
      timestamp: new Date().toISOString(),
    };

    socketRef.current?.emit("send_message", { ...msg, room: "demo-room" });
    setInput("");
  };

  const simulateCustomerMessage = () => {
    const customerMsgs = [
      "Hi, I'm having trouble with my latest invoice. It seems higher than usual.",
      "I recently upgraded my plan, but I didn't expect this much of an increase.",
      "Can you check if there are any duplicate charges?",
      "Thanks for checking. Also, how do I set up auto-pay?"
    ];
    
    const randomMsg = customerMsgs[Math.floor(Math.random() * customerMsgs.length)];
    
    const msg: Message = {
      id: Date.now().toString(),
      role: "customer",
      content: randomMsg,
      timestamp: new Date().toISOString(),
    };

    socketRef.current?.emit("send_message", { ...msg, room: "demo-room" });
  };

  const handleAgentAssist = async () => {
    if (messages.length === 0) return;
    setIsAssisting(true);
    const data = await getAgentAssist(messages.map(m => ({ role: m.role, content: m.content })));
    setAssist(data);
    setIsAssisting(false);
  };

  const handleSummarize = async () => {
    if (messages.length === 0) return;
    setIsSummarizing(true);
    const text = await getConversationSummary(messages.map(m => ({ role: m.role, content: m.content })));
    setSummary(text || "");
    setIsSummarizing(false);
  };

  const useSuggestedResponse = (text: string) => {
    setInput(text);
  };

  return (
    <TooltipProvider>
      <div className="flex flex-col h-screen bg-[#F3F2F1] font-sans text-[#181818]">
        {/* Top Navigation Bar (Salesforce Style) */}
        <header className="h-12 bg-[#001639] text-white flex items-center px-4 justify-between shrink-0">
          <div className="flex items-center gap-4">
            <div className="bg-white/10 p-1.5 rounded">
              <Layout className="w-5 h-5" />
            </div>
            <h1 className="font-semibold text-sm tracking-wide uppercase">Service Console</h1>
            <div className="h-6 w-px bg-white/20 mx-2" />
            <nav className="flex items-center gap-1">
              <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 h-8 text-xs font-normal">
                Home
              </Button>
              <Button variant="ghost" size="sm" className="text-white bg-white/20 h-8 text-xs font-normal">
                Chat: John Doe
              </Button>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-white/50" />
              <Input 
                placeholder="Search Salesforce..." 
                className="h-8 w-64 bg-white/10 border-none text-white placeholder:text-white/40 text-xs pl-9 focus-visible:ring-1 focus-visible:ring-white/30"
              />
            </div>
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10 h-8 w-8">
              <Settings className="w-4 h-4" />
            </Button>
            <Avatar className="h-8 w-8 border border-white/20">
              <AvatarImage src="https://picsum.photos/seed/agent/100/100" />
              <AvatarFallback>AG</AvatarFallback>
            </Avatar>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 flex overflow-hidden">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
            <div className="bg-white border-b px-4 flex items-center justify-between shrink-0">
              <TabsList className="bg-transparent h-10 p-0 gap-6">
                <TabsTrigger value="console" className="data-[state=active]:border-b-2 data-[state=active]:border-[#0176D3] rounded-none bg-transparent px-0 text-xs font-semibold h-10 shadow-none">
                  AGENT CONSOLE
                </TabsTrigger>
                <TabsTrigger value="guide" className="data-[state=active]:border-b-2 data-[state=active]:border-[#0176D3] rounded-none bg-transparent px-0 text-xs font-semibold h-10 shadow-none">
                  INTEGRATION GUIDE
                </TabsTrigger>
              </TabsList>
              <div className="flex items-center gap-3">
                {status && (
                  <div className="flex items-center gap-2 mr-4">
                    <Tooltip>
                      <TooltipTrigger>
                        <div className={`w-2 h-2 rounded-full ${status.salesforce.connected ? "bg-green-500" : "bg-amber-500"}`} />
                      </TooltipTrigger>
                      <TooltipContent>
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold">Salesforce: {status.salesforce.connected ? "Connected" : "Configuration Required"}</p>
                          {status.salesforce.error ? (
                            <p className="text-[9px] text-red-400 leading-tight max-w-[200px]">{status.salesforce.error}</p>
                          ) : !status.salesforce.connected && (
                            <p className="text-[9px] text-amber-400 leading-tight">Please set SF_USERNAME and SF_PASSWORD in Secrets.</p>
                          )}
                        </div>
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger>
                        <div className={`w-2 h-2 rounded-full ${status.gcp.connected ? "bg-green-500" : "bg-amber-500"}`} />
                      </TooltipTrigger>
                      <TooltipContent>
                        <div className="space-y-1">
                          <p className="text-[10px] font-bold">GCP CCAI: {status.gcp.connected ? "Connected" : "Configuration Required"}</p>
                          {!status.gcp.connected && (
                            <p className="text-[9px] text-amber-400 leading-tight">Please set GCP_SERVICE_ACCOUNT_KEY_JSON in Secrets.</p>
                          )}
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                )}
                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 font-medium">
                  Online
                </Badge>
              </div>
            </div>

            <TabsContent value="console" className="flex-1 flex overflow-hidden m-0 p-0">
              {/* Left Sidebar: Customer Info */}
              <aside className="w-80 border-r bg-white flex flex-col shrink-0 overflow-y-auto">
                <div className="p-4 border-b">
                  <div className="flex items-center gap-3 mb-4">
                    <Avatar className="h-12 w-12 rounded-lg">
                      <AvatarImage src="https://picsum.photos/seed/customer/100/100" />
                      <AvatarFallback>JD</AvatarFallback>
                    </Avatar>
                    <div>
                      <h2 className="font-bold text-lg leading-tight">
                        John Doe {status?.salesforce.connected ? "" : "(Demo)"}
                      </h2>
                      <p className="text-xs text-gray-500">Gold Customer • since 2021</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="text-gray-500 mb-1 uppercase tracking-wider font-semibold">Account</p>
                      <p className="font-medium text-[#0176D3] hover:underline cursor-pointer">Global Solutions Group</p>
                    </div>
                    <div>
                      <p className="text-gray-500 mb-1 uppercase tracking-wider font-semibold">Phone</p>
                      <p className="font-medium">+1 (555) 123-4567</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-6">
                  <section>
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                      <Clock className="w-3 h-3" /> Recent Activity
                    </h3>
                    <div className="space-y-3">
                      {[
                        { date: "Oct 12", event: "Billing Inquiry", status: "Closed" },
                        { date: "Oct 10", event: "Plan Upgrade", status: "Completed" },
                        { date: "Sep 28", event: "Support Ticket", status: "Resolved" },
                      ].map((item, i) => (
                        <div key={i} className="flex items-start gap-3 group cursor-pointer">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 shrink-0" />
                          <div>
                            <p className="text-xs font-semibold group-hover:text-[#0176D3]">{item.event}</p>
                            <p className="text-[10px] text-gray-400">{item.date} • {item.status}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section>
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                      <Info className="w-3 h-3" /> Case Details
                    </h3>
                    <Card className="bg-gray-50 border-none shadow-none">
                      <CardContent className="p-3 text-xs space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-500">Case Number:</span>
                          <span className="font-medium">CAS-88291-K</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">Priority:</span>
                          <Badge className="h-4 text-[10px] bg-orange-100 text-orange-700 border-none">High</Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-500">Origin:</span>
                          <span className="font-medium">Web Chat</span>
                        </div>
                      </CardContent>
                    </Card>
                  </section>
                </div>
              </aside>

              {/* Center: Chat Window */}
              <section className="flex-1 flex flex-col bg-white overflow-hidden">
                {/* Chat Header */}
                <div className="h-14 border-b flex items-center justify-between px-4 shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                    <span className="font-bold text-sm">Chat with John Doe</span>
                    <Badge variant="secondary" className="text-[10px] h-5">04:12</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-500">
                      <Phone className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-500">
                      <Video className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-500">
                      <MoreVertical className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* Error Alert */}
                <AnimatePresence>
                  {error && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="bg-red-50 border-b border-red-100 overflow-hidden"
                    >
                      <div className="p-3 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-red-700 text-xs">
                          <Info className="w-4 h-4" />
                          <span>{error}</span>
                        </div>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6 text-red-400 hover:text-red-600 hover:bg-red-100"
                          onClick={() => setError(null)}
                        >
                          <ChevronRight className="w-4 h-4 rotate-90" />
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Messages Area */}
                <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                  <div className="space-y-4 max-w-3xl mx-auto">
                    {messages.length === 0 && (
                      <div className="flex flex-col items-center justify-center h-64 text-center space-y-4">
                        <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center">
                          <MessageSquare className="w-8 h-8 text-blue-500" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-gray-500">Waiting for customer message...</p>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="mt-4 border-dashed"
                            onClick={simulateCustomerMessage}
                          >
                            Simulate Customer Message
                          </Button>
                        </div>
                      </div>
                    )}
                    <AnimatePresence initial={false}>
                      {messages.map((msg) => (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`flex ${msg.role === "agent" ? "justify-end" : "justify-start"}`}
                        >
                          <div className={`max-w-[80%] flex gap-2 ${msg.role === "agent" ? "flex-row-reverse" : "flex-row"}`}>
                            <Avatar className="h-8 w-8 shrink-0">
                              <AvatarImage src={msg.role === "agent" ? "https://picsum.photos/seed/agent/100/100" : "https://picsum.photos/seed/customer/100/100"} />
                              <AvatarFallback>{msg.role === "agent" ? "AG" : "JD"}</AvatarFallback>
                            </Avatar>
                            <div className={`flex flex-col ${msg.role === "agent" ? "items-end" : "items-start"}`}>
                              <div className={`px-4 py-2 rounded-2xl text-sm ${
                                msg.role === "agent" 
                                  ? "bg-[#0176D3] text-white rounded-tr-none" 
                                  : "bg-gray-100 text-gray-800 rounded-tl-none"
                              }`}>
                                {msg.content}
                              </div>
                              <span className="text-[10px] text-gray-400 mt-1">
                                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </ScrollArea>

                {/* Input Area */}
                <div className="p-4 border-t bg-gray-50 shrink-0">
                  <form onSubmit={handleSendMessage} className="flex gap-2 max-w-3xl mx-auto">
                    <Input 
                      placeholder="Type your response..." 
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      className="flex-1 bg-white border-gray-200 focus-visible:ring-[#0176D3]"
                    />
                    <Button type="submit" className="bg-[#0176D3] hover:bg-[#015BA2]">
                      <Send className="w-4 h-4 mr-2" /> Send
                    </Button>
                  </form>
                  <div className="flex items-center gap-4 mt-2 max-w-3xl mx-auto">
                    <button className="text-[10px] text-gray-500 hover:text-[#0176D3] flex items-center gap-1">
                      <FileText className="w-3 h-3" /> Quick Text
                    </button>
                    <button className="text-[10px] text-gray-500 hover:text-[#0176D3] flex items-center gap-1">
                      <BookOpen className="w-3 h-3" /> Knowledge
                    </button>
                    <button 
                      className="text-[10px] text-blue-600 font-semibold hover:underline ml-auto"
                      onClick={simulateCustomerMessage}
                    >
                      + Simulate Customer Reply
                    </button>
                  </div>
                </div>
              </section>

              {/* Right Sidebar: Agent Assist */}
              <aside className="w-80 border-l bg-white flex flex-col shrink-0 overflow-hidden">
                <div className="p-4 border-b flex items-center justify-between shrink-0">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <Zap className="w-4 h-4 text-yellow-500" /> Agent Assist
                  </h3>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleAgentAssist}>
                    <Clock className={`w-3 h-3 ${isAssisting ? "animate-spin" : ""}`} />
                  </Button>
                </div>

                <ScrollArea className="flex-1">
                  <div className="p-4 space-y-6">
                    {/* Suggested Response */}
                    <section>
                      <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Recommended Response</h4>
                      {isAssisting ? (
                        <div className="space-y-2 animate-pulse">
                          <div className="h-12 bg-gray-100 rounded" />
                        </div>
                      ) : assist ? (
                        <Card className="border-blue-100 bg-blue-50/50 shadow-none group relative overflow-hidden">
                          <div className="absolute top-0 left-0 w-1 h-full bg-blue-500" />
                          <CardContent className="p-3">
                            <p className="text-xs text-gray-700 mb-3 leading-relaxed italic">
                              "{assist.recommendedResponse}"
                            </p>
                            <Button 
                              size="sm" 
                              variant="outline" 
                              className="w-full h-7 text-[10px] font-bold bg-white border-blue-200 text-blue-600 hover:bg-blue-600 hover:text-white transition-colors"
                              onClick={() => useSuggestedResponse(assist.recommendedResponse)}
                            >
                              Apply to Chat
                            </Button>
                          </CardContent>
                        </Card>
                      ) : (
                        <p className="text-xs text-gray-400 italic">No suggestions yet. Start a conversation to see AI recommendations.</p>
                      )}
                    </section>

                    {/* Knowledge Base */}
                    <section>
                      <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Knowledge Articles</h4>
                      {isAssisting ? (
                        <div className="space-y-2 animate-pulse">
                          <div className="h-8 bg-gray-100 rounded" />
                        </div>
                      ) : assist ? (
                        <div className="space-y-2">
                          <div className="p-2 border rounded-md hover:border-blue-300 hover:bg-blue-50 cursor-pointer transition-all group">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[10px] font-bold text-blue-600">ARTICLE</span>
                              <ExternalLink className="w-3 h-3 text-gray-300 group-hover:text-blue-500" />
                            </div>
                            <p className="text-xs font-semibold leading-snug">{assist.knowledgeBase}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 border border-dashed rounded-md text-center">
                          <p className="text-[10px] text-gray-400">Relevant articles will appear here</p>
                        </div>
                      )}
                    </section>

                    {/* Suggested Action */}
                    <section>
                      <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-3">Suggested Action</h4>
                      {isAssisting ? (
                        <div className="h-8 bg-gray-100 rounded animate-pulse" />
                      ) : assist ? (
                        <div className="flex items-center gap-2 p-2 bg-green-50 border border-green-100 rounded-md">
                          <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                          <span className="text-xs font-medium text-green-700">{assist.suggestedAction}</span>
                        </div>
                      ) : null}
                    </section>

                    {/* Conversation Summary */}
                    <section className="pt-4 border-t">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Conversation Summary</h4>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="h-6 text-[10px] text-blue-600 font-bold hover:bg-blue-50"
                          onClick={handleSummarize}
                          disabled={isSummarizing || messages.length === 0}
                        >
                          {isSummarizing ? "Updating..." : "Generate"}
                        </Button>
                      </div>
                      <Card className="bg-gray-50 border-none shadow-none">
                        <CardContent className="p-3">
                          {summary ? (
                            <div className="text-xs text-gray-600 space-y-2 whitespace-pre-line">
                              {summary}
                            </div>
                          ) : (
                            <p className="text-[10px] text-gray-400 italic text-center">Click generate to summarize the current session.</p>
                          )}
                        </CardContent>
                      </Card>
                    </section>
                  </div>
                </ScrollArea>
              </aside>
            </TabsContent>

            <TabsContent value="guide" className="flex-1 overflow-y-auto m-0 p-8 bg-white">
              <div className="max-w-4xl mx-auto space-y-12 pb-20">
                <header className="space-y-4">
                  <h2 className="text-3xl font-bold text-[#001639]">Google CCAI & Salesforce Integration Guide</h2>
                  <p className="text-lg text-gray-600 leading-relaxed">
                    This guide outlines the step-by-step process for integrating Google Dialogflow CX and Agent Assist into a Salesforce Service Cloud environment.
                  </p>
                </header>

                <section className="space-y-6">
                  <h3 className="text-xl font-bold flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-[#001639] text-white flex items-center justify-center text-sm">1</span>
                    Architecture Overview
                  </h3>
                  <div className="p-6 bg-blue-50 rounded-xl border border-blue-100">
                    <p className="text-sm text-gray-700 leading-relaxed mb-4">
                      The integration uses a cloud-native architecture where Salesforce acts as the Agent Desktop (Frontend) and Google Cloud provides the Conversational AI (CCAI) layer.
                    </p>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <li className="bg-white p-4 rounded-lg shadow-sm border">
                        <h4 className="font-bold text-sm mb-1">Dialogflow CX</h4>
                        <p className="text-xs text-gray-500">Handles the initial customer interaction and intent fulfillment.</p>
                      </li>
                      <li className="bg-white p-4 rounded-lg shadow-sm border">
                        <h4 className="font-bold text-sm mb-1">Agent Assist</h4>
                        <p className="text-xs text-gray-500">Provides real-time suggestions and knowledge base lookups for agents.</p>
                      </li>
                      <li className="bg-white p-4 rounded-lg shadow-sm border">
                        <h4 className="font-bold text-sm mb-1">Salesforce Canvas/LWC</h4>
                        <p className="text-xs text-gray-500">Embeds the CCAI interface directly into the Salesforce console.</p>
                      </li>
                      <li className="bg-white p-4 rounded-lg shadow-sm border">
                        <h4 className="font-bold text-sm mb-1">Pub/Sub or Webhooks</h4>
                        <p className="text-xs text-gray-500">Synchronizes data between GCP and Salesforce in real-time.</p>
                      </li>
                    </ul>
                  </div>
                </section>

                <section className="space-y-6">
                  <h3 className="text-xl font-bold flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-[#001639] text-white flex items-center justify-center text-sm">2</span>
                    Step-by-Step Implementation
                  </h3>
                  
                  <div className="space-y-8">
                    <div className="border-l-2 border-gray-100 pl-6 space-y-4">
                      <h4 className="font-bold text-lg">Phase 1: Google Cloud Setup</h4>
                      <ol className="list-decimal list-inside text-sm text-gray-600 space-y-3">
                        <li>Create a GCP Project and enable <strong>Dialogflow API</strong> and <strong>Agent Assist API</strong>.</li>
                        <li>Build your Dialogflow CX Agent with flows, pages, and intents.</li>
                        <li>Configure <strong>Conversation Profiles</strong> in Agent Assist to define suggestion types (Smart Reply, Article Suggestion).</li>
                        <li>Create a Service Account with <code>Dialogflow API Client</code> and <code>Conversation Manager</code> roles.</li>
                      </ol>
                    </div>

                    <div className="border-l-2 border-gray-100 pl-6 space-y-4">
                      <h4 className="font-bold text-lg">Phase 2: Salesforce Configuration</h4>
                      <ol className="list-decimal list-inside text-sm text-gray-600 space-y-3">
                        <li>Enable <strong>Omni-Channel</strong> and <strong>Chat</strong> in Salesforce Setup.</li>
                        <li>Create a <strong>Connected App</strong> to handle OAuth between Salesforce and your integration middleware.</li>
                        <li>Develop a <strong>Lightning Web Component (LWC)</strong> or use <strong>Salesforce Canvas</strong> to host the CCAI widget.</li>
                        <li>Use <strong>Salesforce Streaming API</strong> (CometD) to listen for message events and forward them to GCP.</li>
                      </ol>
                    </div>

                    <div className="border-l-2 border-gray-100 pl-6 space-y-4">
                      <h4 className="font-bold text-lg">Phase 3: Middleware / Integration Layer</h4>
                      <ol className="list-decimal list-inside text-sm text-gray-600 space-y-3">
                        <li>Deploy a Node.js/Express service (like this demo) to act as the bridge.</li>
                        <li>Implement the <code>analyzeContent</code> method from the Agent Assist API to process incoming chat messages.</li>
                        <li>Securely store and manage API keys using <strong>Secret Manager</strong>.</li>
                        <li>Implement Webhooks to push Dialogflow fulfillment data (e.g., customer intent) into Salesforce Case fields.</li>
                      </ol>
                    </div>
                  </div>
                </section>

                {/* New Diagnostics Section */}
                <section className="space-y-6 pt-6 border-t">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-bold flex items-center gap-3">
                      <ShieldCheck className="w-6 h-6 text-green-600" />
                      System Diagnostics
                    </h3>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="text-xs text-blue-600 flex items-center gap-1"
                      onClick={() => {
                        setStatus(null);
                        fetch("/api/status?refresh=true")
                          .then(res => res.json())
                          .then(data => setStatus(data));
                      }}
                    >
                      <Zap className="w-3 h-3" />
                      Force Refresh
                    </Button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="border-none bg-gray-50">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-bold flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${status?.salesforce.connected ? "bg-green-500" : "bg-amber-500"}`} />
                          Salesforce Secrets
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-500">SF_USERNAME</span>
                          {status?.salesforce.user ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <XCircle className="w-3 h-3 text-gray-300" />}
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-500">SF_PASSWORD</span>
                          {status?.salesforce.connected || status?.salesforce.error ? <CheckCircle2 className="w-3 h-3 text-green-500" /> : <XCircle className="w-3 h-3 text-gray-300" />}
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-500">SF_SECURITY_TOKEN</span>
                          <Badge variant="outline" className="text-[8px] h-4">Required if IP not allowlisted</Badge>
                        </div>
                        {status?.salesforce.error && (
                          <div className="mt-2 p-2 bg-red-50 border border-red-100 rounded text-[10px] text-red-600 leading-tight">
                            <strong>Error:</strong> {status.salesforce.error}
                            <div className="mt-2 pt-2 border-t border-red-200">
                              <p className="font-bold mb-1">Troubleshooting Checklist:</p>
                              <ul className="list-disc list-inside space-y-1">
                                <li>Verify your <strong>Username</strong> (usually an email).</li>
                                <li>Ensure <strong>SF_SECURITY_TOKEN</strong> is provided.</li>
                                <li>Check if <strong>SF_LOGIN_URL</strong> is correct (Sandbox vs Prod).</li>
                                <li>Check the <strong>Terminal Logs</strong> for masked character verification.</li>
                              </ul>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    <Card className="border-none bg-gray-50">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-bold flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${status?.gcp.connected ? "bg-green-500" : "bg-amber-500"}`} />
                          Google Cloud Secrets
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-500">GCP_PROJECT_ID</span>
                          {status?.gcp.projectId ? <CheckCircle2 className="text-green-500 w-3 h-3" /> : <XCircle className="w-3 h-3 text-gray-300" />}
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-500">GCP_SERVICE_ACCOUNT_KEY_JSON</span>
                          {status?.gcp.connected ? <CheckCircle2 className="text-green-500 w-3 h-3" /> : <XCircle className="w-3 h-3 text-gray-300" />}
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-500">GCP_AGENT_ID</span>
                          {status?.gcp.agentId ? <CheckCircle2 className="text-green-500 w-3 h-3" /> : <XCircle className="w-3 h-3 text-gray-300" />}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </section>

                <section className="space-y-6">
                  <h3 className="text-xl font-bold flex items-center gap-3">
                    <span className="w-8 h-8 rounded-full bg-[#001639] text-white flex items-center justify-center text-sm">3</span>
                    Required Permissions
                  </h3>
                  <Card className="shadow-none border-gray-200">
                    <CardContent className="p-0">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-gray-50 text-gray-500 uppercase text-[10px] font-bold">
                          <tr>
                            <th className="px-6 py-3">System</th>
                            <th className="px-6 py-3">Permission / Role</th>
                            <th className="px-6 py-3">Purpose</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          <tr>
                            <td className="px-6 py-4 font-semibold">Google Cloud</td>
                            <td className="px-6 py-4">Dialogflow API Admin</td>
                            <td className="px-6 py-4">Manage agents and flows</td>
                          </tr>
                          <tr>
                            <td className="px-6 py-4 font-semibold">Google Cloud</td>
                            <td className="px-6 py-4">Conversation Manager</td>
                            <td className="px-6 py-4">Create and manage Agent Assist sessions</td>
                          </tr>
                          <tr>
                            <td className="px-6 py-4 font-semibold">Salesforce</td>
                            <td className="px-6 py-4">API Enabled</td>
                            <td className="px-6 py-4">Allow external system integration</td>
                          </tr>
                          <tr>
                            <td className="px-6 py-4 font-semibold">Salesforce</td>
                            <td className="px-6 py-4">Customize Application</td>
                            <td className="px-6 py-4">Create Connected Apps and LWC</td>
                          </tr>
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>
                </section>

                <section className="bg-gray-900 text-white p-8 rounded-2xl space-y-6">
                  <h3 className="text-xl font-bold">Deployment & Re-platforming</h3>
                  <p className="text-gray-400 text-sm leading-relaxed">
                    To scale this solution for production, consider the following cloud-native patterns:
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <h4 className="text-blue-400 font-bold text-sm">Containerization</h4>
                      <p className="text-xs text-gray-500">Use Docker and Kubernetes (GKE) for the integration middleware to ensure high availability and auto-scaling.</p>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-blue-400 font-bold text-sm">Event-Driven</h4>
                      <p className="text-xs text-gray-500">Use Google Cloud Pub/Sub to decouple the chat processing from the Salesforce UI for better performance.</p>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-blue-400 font-bold text-sm">Observability</h4>
                      <p className="text-xs text-gray-500">Integrate Cloud Logging and Monitoring to track API latency and Agent Assist accuracy.</p>
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-blue-400 font-bold text-sm">Security</h4>
                      <p className="text-xs text-gray-500">Implement mTLS or OAuth 2.0 with JWT for all communication between Salesforce, Middleware, and GCP.</p>
                    </div>
                  </div>
                </section>
              </div>
            </TabsContent>
          </Tabs>
        </main>

        {/* Footer / Status Bar */}
        <footer className="h-8 bg-white border-t flex items-center px-4 justify-between shrink-0 text-[10px] text-gray-500">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500" /> Omni-Channel: Available
            </span>
            <span>Agent: sachinn@globalsolgroup.com</span>
          </div>
          <div className="flex items-center gap-4">
            <span>Dialogflow CX: Connected</span>
            <span>Agent Assist: Active</span>
          </div>
        </footer>
      </div>
    </TooltipProvider>
  );
}
