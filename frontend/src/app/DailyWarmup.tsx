"use client";
import Link from "next/link";
import {useEffect, useState} from "react";
import {Timer} from "lucide-react";

// Deliberately small. The full practice bank belongs to the signed-in round route.
const daily: [string,string[],number,string][] = [
 ["A ₹600 course is discounted by 20%, then taxed at 5%. What is the final price?",["₹480","₹504","₹510","₹525"],1,"The discount leaves ₹480. Tax adds ₹24 for a total of ₹504."],
 ["Mina finishes ahead of Jai but behind Ali. Tara beats Ali. Who finishes second?",["Mina","Tara","Jai","Ali"],3,"The order is Tara, Ali, Mina, Jai."],
 ["A process runs in 40 seconds instead of 50. By what percentage did the time fall?",["10%","25%","20%","80%"],2,"The saving is 10 seconds out of the original 50. Divide 10 by 50 to get 20%."],
 ["A number doubles and then loses 3 at each step. What follows 5, 7, 11, 19?",["35","38","31","41"],0,"Double 19 to get 38, then subtract 3."],
 ["Eight people each shake hands with every other person once. How many handshakes?",["56","28","32","16"],1,"Each person has seven partners. Divide 8 × 7 by two because each handshake involves two people."],
 ["A team averages 12 fixes a day for four days. How many fixes on day five bring the average to 14?",["14","18","20","22"],3,"Five days need 70 fixes. The first four produced 48, leaving 22."],
 ["A bag holds three red and two blue tokens. Two are drawn without replacement. What is the chance both are blue?",["1/5","4/25","1/10","2/5"],2,"The first chance is 2/5. Only one of four remaining tokens is blue. Multiply to get 1/10."],
];
export default function DailyWarmup(){
 const [day,setDay]=useState(0);
 const [choice,pick]=useState<number|null>(null);
 const [done,finish]=useState(false);
 const [ready,setReady]=useState(false);
 useEffect(()=>{
   const today=Math.floor((Date.now()+19800000)/86400000);
   setDay(today%daily.length);setReady(true);
   try {
     const saved=JSON.parse(localStorage.getItem("qubira:warmup:1")||"null");
     if(saved?.day===today && Number.isInteger(saved.choice) && saved.choice>=0 && saved.choice<4){
       pick(saved.choice);finish(true);
     }
   }catch{}
 },[]);
 const [question,options,answer,guide]=daily[day];
 function submit(){
   if(choice===null)return;
   finish(true);
   try{localStorage.setItem("qubira:warmup:1",JSON.stringify({day:Math.floor((Date.now()+19800000)/86400000),choice}))}catch{}
 }
 return <section aria-label="Daily warm-up" className="study-start rounded-3xl border border-[var(--border-default)] p-5 sm:p-8 space-y-5">
 <div className="flex justify-between gap-2 text-xs font-semibold text-[var(--accent-strong)]">
 <span className="flex items-center gap-2"><Timer size={16}/>Daily warm-up</span><span>No login needed</span></div>
 <h2 className="text-lg font-semibold sm:text-2xl leading-snug">{ready?question:"Loading today’s question…"}</h2>
 <div className="grid grid-cols-2 gap-2">{options.map((option,i)=>
 <button key={option} className="apt-option" disabled={!ready||done} aria-pressed={choice===i} onClick={()=>pick(i)}><span aria-hidden>{"ABCD"[i]}</span>{ready?option:"…"}</button>)}</div>
 {done?<div role="status" className="space-y-2">
 <strong>{choice===answer?"Correct!":"Answer · "+options[answer]}</strong>
 <p className="text-sm leading-relaxed">{guide}</p>
 <Link href="/placement-preparation" className="inline-block py-3 underline font-semibold">Try a three-question challenge →</Link>
 </div>:<button className="w-full rounded-xl py-3 bg-[var(--accent)] text-[var(--text-on-accent)] font-semibold disabled:opacity-50" disabled={choice===null} onClick={submit}>Check answer</button>}
 </section>
}
