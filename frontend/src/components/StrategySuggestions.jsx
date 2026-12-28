import {
  Rocket, Target, IndianRupee, ShieldAlert, Sparkles, Trophy, Clock3,
  CalendarCheck, CreditCard, Timer, Users, DoorClosed, BadgeCheck, Leaf,
  Clock, MessageCircle, Archive, ChefHat, Salad, PartyPopper, ShoppingBag,
  Laptop, Repeat, Trees, Palette, Egg, Truck, Monitor, Tag, Moon,
  Calendar, Shield, Dumbbell, FileX, Apple, Package, Star, Scissors,
  User, RotateCcw, BadgePercent, ShieldCheck, RefreshCw, HelpCircle,
  Blend, LineChart, Play, Home, ClipboardList, Percent, PenTool,
  Briefcase, GraduationCap, CalendarDays, Heart, Wallet, Award, Zap,
} from 'lucide-react'
import Chip from './strategy/Chip'
import SectionHeading from './strategy/SectionHeading'
import StrategyCard from './strategy/StrategyCard'
import {
  buildStrategyModel,
  formatNumber,
  formatPrice,
  formatScore,
} from '../utils/parseStrategy'

const DIFF_ICONS = {
  'Online booking': CalendarCheck,
  'Loyalty cards': CreditCard,
  'Express slots': Timer,
  'Unisex service': Users,
  'Private suites': DoorClosed,
  'Membership plans': BadgeCheck,
  'Ayurvedic options': Leaf,
  '24/7 delivery': Clock,
  'Generic advisory': MessageCircle,
  'Prescription storage': Archive,
  'Live kitchen': ChefHat,
  'Dietary menu': Salad,
  'Party hall': PartyPopper,
  'Online ordering': ShoppingBag,
  'Co-working layout': Laptop,
  'Subscription plans': Repeat,
  'Outdoor seating': Trees,
  'Custom designs': Palette,
  'Eggless specials': Egg,
  'Same day delivery': Truck,
  'Self-ordering kiosk': Monitor,
  'Budget combos': Tag,
  'Late night delivery': Moon,
  'Online appointments': Calendar,
  'WhatsApp consult': MessageCircle,
  'Insurance empanelled': Shield,
  'AI workout plans': Dumbbell,
  'No-contract plans': FileX,
  'Nutrition coach': Apple,
  '24/7 access': Clock,
  'Subscription boxes': Package,
  'Loyalty points': Star,
  'Farm fresh': Leaf,
  'Custom stitching': Scissors,
  'Personal stylist': User,
  'Try & buy returns': RotateCcw,
  'Price match': BadgePercent,
  'Extended warranty': ShieldCheck,
  'In-store demo': Monitor,
  'Trade-in': RefreshCw,
  'Doubt clearing': HelpCircle,
  'Hybrid mode': Blend,
  'Performance tracking': LineChart,
  'Free demo': Play,
  'Doorstep service': Home,
  'Real-time job card': ClipboardList,
  '6-month warranty': Shield,
  'Graphic design support': PenTool,
  'Bulk discounts': Percent,
  'Job placement': Briefcase,
  'Industry trainers': GraduationCap,
  'Weekend batches': CalendarDays,
  'Customer loyalty': Heart,
  'Digital payments': Wallet,
  'Quality promise': Award,
}

function EmptyNote({ children }) {
  return (
    <p className="text-[15px] leading-[1.5] text-[#94A3B8]">{children}</p>
  )
}

function Caption({ children }) {
  return (
    <p className="mt-4 text-[15px] leading-[1.5] text-[#94A3B8]">{children}</p>
  )
}

export default function StrategySuggestions({ report }) {
  const model = buildStrategyModel(report)
  const top = model.topCompetitor
  const topName = top?.name || '—'
  const topLocation = top?.location || top?.business_subtype || 'Location unavailable'

  return (
    <section
      data-strategy-dashboard
      aria-labelledby="strategy-suggestions-title"
      className="pdf-keep rounded-3xl bg-[#0F1726] p-6 pb-24 md:p-8 md:pb-24"
    >
      <header className="mb-8 flex items-start gap-3">
        <div
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl
                     border border-white/[0.08] bg-[#1A2336]"
        >
          <Rocket size={18} className="text-[#FB923C]" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2
            id="strategy-suggestions-title"
            className="font-display text-2xl leading-tight text-[#F1F5F9]"
          >
            Strategy Suggestions
          </h2>
          <p className="mt-1 text-[15px] leading-[1.5] text-[#94A3B8]">
            Your launch plan, based on nearby competitors
          </p>
        </div>
      </header>

      <div
        className="mb-8 rounded-2xl border border-white/[0.08] border-l-4 border-l-[#2DD4BF]
                   bg-[#1A2336] p-6 transition-[border-color] duration-150 hover:border-white/20
                   hover:border-l-[#2DD4BF]"
      >
        <p className="text-[12px] font-semibold uppercase tracking-wide text-[#2DD4BF]">
          Market outlook
        </p>
        <p className="mt-2 text-[28px] font-semibold leading-tight text-[#F1F5F9] md:text-[32px]">
          {model.outlookHeadline || 'Outlook unavailable'}
        </p>
        <p className="mt-2 text-[15px] leading-[1.5] text-[#94A3B8]">
          {model.outlookDetail || 'No outlook details were generated for this market.'}
        </p>
      </div>

      {model.extras.length > 0 && (
        <div className="mb-8 space-y-4">
          {model.extras.map((item) => (
            <div
              key={`${item.tag}-${item.content}`}
              className="rounded-2xl border border-white/[0.08] bg-[#1A2336] px-6 py-4
                         transition-[border-color] duration-150 hover:border-white/20"
            >
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[#FB923C]">
                {item.tag}
              </p>
              <p className="mt-1 text-[15px] leading-[1.5] text-[#F1F5F9]">{item.content}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mb-8">
        <SectionHeading>Start here</SectionHeading>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <StrategyCard label="Lead with" icon={Target} accent="#FB923C">
            {model.leadServices.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {model.leadServices.map((service) => (
                  <Chip key={service}>{service}</Chip>
                ))}
              </div>
            ) : (
              <EmptyNote>No lead services available.</EmptyNote>
            )}
            <Caption>{model.leadCaption}</Caption>
          </StrategyCard>

          <StrategyCard label="Entry price" icon={IndianRupee} accent="#60A5FA">
            <p className="text-[40px] font-semibold leading-none text-[#60A5FA]">
              {formatPrice(model.entry)}
            </p>
            {model.priceDeltaLabel ? (
              <p
                className={`mt-3 inline-flex rounded-full px-3 py-1 text-[13px] font-semibold leading-5
                  ${model.priceDeltaTone === 'below'
                    ? 'bg-[#4ADE80]/15 text-[#4ADE80]'
                    : model.priceDeltaTone === 'above'
                      ? 'bg-[#F87171]/15 text-[#F87171]'
                      : 'bg-white/[0.06] text-[#F1F5F9]'
                  }`}
              >
                {model.priceDeltaLabel}
              </p>
            ) : (
              <p className="mt-3 text-[15px] leading-[1.5] text-[#94A3B8]">
                Median comparison unavailable.
              </p>
            )}
            <Caption>{model.entryCaption}</Caption>
          </StrategyCard>
        </div>
      </div>

      <div className="mb-8">
        <SectionHeading>Stand out</SectionHeading>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <StrategyCard label="Rival weakness" icon={ShieldAlert} accent="#F87171">
            <p className="break-words text-[22px] font-semibold leading-snug text-[#F1F5F9]">
              {model.weakness || 'No shared weakness found'}
            </p>
            <Caption>
              {model.weaknessDetail || 'Competitor weakness data is unavailable for this area.'}
            </Caption>
          </StrategyCard>

          <StrategyCard label="Differentiators" icon={Sparkles} accent="#C084FC">
            {model.differentiators.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3">
                {model.differentiators.map((item) => {
                  const Icon = DIFF_ICONS[item] || Sparkles
                  return (
                    <li
                      key={item}
                      className="flex min-w-0 items-center gap-2 rounded-xl border border-white/[0.08]
                                 bg-white/[0.03] px-3 py-2"
                    >
                      <Icon size={16} className="flex-shrink-0 text-[#C084FC]" aria-hidden="true" />
                      <span className="truncate text-[14px] font-medium leading-5 text-[#F1F5F9]" title={item}>
                        {item}
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <EmptyNote>No differentiators listed.</EmptyNote>
            )}
          </StrategyCard>
        </div>

        <div className="mt-4 space-y-3">
          {(model.quickWins.length > 0 ? model.quickWins : ['No quick-win guidance available.']).map((win) => (
            <div
              key={win}
              className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-[#1A2336]
                         px-6 py-3 transition-[border-color] duration-150 hover:border-white/20"
            >
              <Zap size={16} className="mt-0.5 flex-shrink-0 text-[#4ADE80]" aria-hidden="true" />
              <p className="text-[15px] leading-[1.5] text-[#F1F5F9]">
                <span className="mr-2 font-semibold text-[#4ADE80]">Quick win</span>
                {win}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <SectionHeading>Keep in view</SectionHeading>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <StrategyCard label="Top competitor" icon={Trophy} accent="#FACC15">
            {top ? (
              <>
                <p className="break-words text-[22px] font-semibold leading-snug text-[#F1F5F9]" title={topName}>
                  {topName}
                </p>
                <p className="mt-1 break-words text-[15px] leading-[1.5] text-[#94A3B8]" title={topLocation}>
                  {topLocation}
                </p>
                <dl className="mt-4 grid grid-cols-3 gap-3">
                  <div>
                    <dt className="text-[12px] font-medium uppercase tracking-wide text-[#94A3B8]">Score</dt>
                    <dd className="mt-1 text-[20px] font-semibold text-[#FACC15]">
                      {formatScore(top.score)}/10
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] font-medium uppercase tracking-wide text-[#94A3B8]">Rating</dt>
                    <dd className="mt-1 flex items-center gap-1 text-[20px] font-semibold text-[#F1F5F9]">
                      <Star size={16} className="text-[#FACC15]" fill="currentColor" aria-hidden="true" />
                      <span>{formatScore(top.rating)}</span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] font-medium uppercase tracking-wide text-[#94A3B8]">Reviews</dt>
                    <dd className="mt-1 text-[20px] font-semibold text-[#F1F5F9]">
                      {formatNumber(top.review_count)}
                    </dd>
                  </div>
                </dl>
                <Caption>{model.watchCaption}</Caption>
              </>
            ) : (
              <EmptyNote>No competitor to watch yet.</EmptyNote>
            )}
          </StrategyCard>

          <StrategyCard label="Do later" icon={Clock3} accent="#94A3B8">
            {model.deferServices.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {model.deferServices.map((service) => (
                  <Chip key={service} muted>{service}</Chip>
                ))}
              </div>
            ) : (
              <EmptyNote>No services to defer.</EmptyNote>
            )}
            <Caption>{model.deferCaption}</Caption>
          </StrategyCard>
        </div>
      </div>
    </section>
  )
}
