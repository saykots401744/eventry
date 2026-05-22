"use client";

import Image from "next/image";
import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { Calendar, QrCode, BarChart3, Users, Shield, Zap } from "lucide-react";

const features = [
  {
    icon: Calendar,
    title: "Beautiful Event Pages",
    desc: "Create stunning event pages with rich descriptions, cover images, and custom ticket tiers in minutes.",
    color: "from-jungle-teal/20 to-primary/20",
    iconColor: "text-jungle-teal",
    bg: "bg-jungle-teal/10",
  },
  {
    icon: QrCode,
    title: "Instant QR Check-In",
    desc: "Scan QR codes at the door in under a second. Works offline — no connectivity worries at your venue.",
    color: "from-granite/20 to-pine-teal/20",
    iconColor: "text-granite",
    bg: "bg-granite/10",
  },
  {
    icon: BarChart3,
    title: "Real-time Analytics",
    desc: "Live ticket sales, check-in rates, and revenue breakdowns. Make smarter decisions on the fly.",
    color: "from-emerald-500/20 to-teal-500/20",
    iconColor: "text-emerald-500",
    bg: "bg-emerald-500/10",
  },
  {
    icon: Users,
    title: "Team Collaboration",
    desc: "Invite staff, assign roles, and manage your entire team from a single dashboard.",
    color: "from-orange-500/20 to-amber-500/20",
    iconColor: "text-orange-500",
    bg: "bg-orange-500/10",
  },
  {
    icon: Shield,
    title: "Secure Payments",
    desc: "PayPal-powered checkout with marketplace splits. Your attendees pay with confidence.",
    color: "from-rose-500/20 to-pink-500/20",
    iconColor: "text-rose-500",
    bg: "bg-rose-500/10",
  },
  {
    icon: Zap,
    title: "Built for Any Scale",
    desc: "From 10-person workshops to 10,000-seat festivals — the same powerful tools, every time.",
    color: "from-yellow-500/20 to-amber-500/20",
    iconColor: "text-yellow-500",
    bg: "bg-yellow-500/10",
  },
];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09 } },
};
const item = {
  hidden: { opacity: 0, y: 28 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" as const } },
};

export function FeaturesSection() {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });

  return (
    <section className="py-28 bg-background overflow-hidden" ref={ref}>
      <div className="container">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="text-center mb-14"
        >
          <p className="text-sm font-semibold text-primary uppercase tracking-widest mb-3">Features</p>
          <h2 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight">
            Everything you need to run great events
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            One platform to replace the scattered tools, spreadsheets, and manual processes.
          </p>
        </motion.div>

        <motion.div
          variants={container}
          initial="hidden"
          animate={inView ? "show" : "hidden"}
          className="grid md:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {features.map((f) => (
            <motion.div
              key={f.title}
              variants={item}
              className="group relative rounded-2xl border bg-card p-6 hover:shadow-xl transition-all duration-300 hover:-translate-y-1 overflow-hidden cursor-default"
            >
              <div
                className={`absolute inset-0 bg-gradient-to-br ${f.color} opacity-0 group-hover:opacity-100 transition-opacity duration-500`}
              />
              <div className="relative">
                <div className={`inline-flex p-3 rounded-xl ${f.bg} mb-4 group-hover:scale-110 transition-transform duration-300`}>
                  <f.icon className={`h-5 w-5 ${f.iconColor}`} />
                </div>
                <h3 className="text-base font-semibold mb-2">{f.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{f.desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* Showcase image strip */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="mt-16 grid md:grid-cols-2 gap-5"
        >
          {/* Wide left */}
          <div className="relative rounded-3xl overflow-hidden shadow-2xl border aspect-[16/9]">
            <Image
              src="https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=900&h=500&fit=crop"
              alt="Conference event"
              fill
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-primary/75 via-primary/40 to-transparent flex items-end p-8">
              <div>
                <p className="text-white/70 text-xs font-semibold uppercase tracking-widest mb-2">Built for scale</p>
                <h3 className="text-2xl font-bold text-white leading-snug">
                  From 10 to 10,000<br />attendees
                </h3>
              </div>
            </div>
          </div>

          {/* Right column — two stacked images */}
          <div className="flex flex-col gap-5">
            <div className="relative rounded-3xl overflow-hidden shadow-2xl border flex-1" style={{ minHeight: 160 }}>
              <Image
                src="https://images.unsplash.com/photo-1511578314322-379afb476865?w=700&h=300&fit=crop"
                alt="Event check-in"
                fill
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-violet-900/70 via-violet-900/30 to-transparent flex items-end p-6">
                <div>
                  <p className="text-white/70 text-xs font-semibold uppercase tracking-widest mb-1">Check-in</p>
                  <h3 className="text-lg font-bold text-white">Scan in under a second</h3>
                </div>
              </div>
            </div>
            <div className="relative rounded-3xl overflow-hidden shadow-2xl border flex-1" style={{ minHeight: 160 }}>
              <Image
                src="https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=700&h=300&fit=crop"
                alt="Crowd at event"
                fill
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-rose-900/70 via-rose-900/30 to-transparent flex items-end p-6">
                <div>
                  <p className="text-white/70 text-xs font-semibold uppercase tracking-widest mb-1">Community</p>
                  <h3 className="text-lg font-bold text-white">Real people, real moments</h3>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
