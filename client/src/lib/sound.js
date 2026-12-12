/**
 * @file sound.js
 * مولّد نغمات تنبيه هادئة وراقية باستخدام Web Audio API بدون الحاجة لملفات صوتية خارجية.
 * - نغمة لطيفة لبصمة الحضور أو الانصراف
 * - نغمة ثلاثية هادئة ومميزة لاكتمال تحضير الدائرة
 */

let sharedAudioCtx = null

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || window.webkitAudioContext
  if (!AudioCtx) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx()
  }
  return sharedAudioCtx
}

/**
 * فتح قفل الصوت عند أول تفاعل للمستخدم مع الصفحة لتعمل النغمات التلقائية بسلاسة
 */
export function unlockAudioOnFirstInteraction() {
  if (typeof window === 'undefined') return () => {}

  const unlock = () => {
    try {
      const ctx = getAudioContext()
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {})
      }
    } catch {
      // تجاهل أي قيود من المتصفح
    }
  }

  window.addEventListener('pointerdown', unlock, { once: true, passive: true })
  window.addEventListener('keydown', unlock, { once: true, passive: true })

  return () => {
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }
}

/**
 * تشغيل نغمة واحدة ناعمة بالتردد والزمن المحددين
 */
function scheduleTone(ctx, freq, startOffset, duration, peakGain = 0.12) {
  const now = ctx.currentTime + startOffset
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, now)

  // غلاف صوتي ناعم (Fade-in سريع جداً و Fade-out سلس لمنع الطقطقة)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + duration + 0.02)
}

/**
 * تشغيل نغمة تنبيه هادئة حسب نوع الإشعار
 * @param {'check_in' | 'check_out' | 'dept_completed'} type
 */
export function playNotificationChime(type = 'check_in') {
  try {
    const ctx = getAudioContext()
    if (!ctx) return

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }

    if (type === 'dept_completed') {
      // نغمة احتفالية ثلاثية راقية وهادئة (C5 -> E5 -> G5)
      scheduleTone(ctx, 523.25, 0, 0.28, 0.11)
      scheduleTone(ctx, 659.25, 0.12, 0.32, 0.12)
      scheduleTone(ctx, 783.99, 0.24, 0.55, 0.14)
    } else if (type === 'check_out') {
      // نغمة هادئة مزدوجة دافئة للانصراف (G5 -> E5)
      scheduleTone(ctx, 783.99, 0, 0.24, 0.1)
      scheduleTone(ctx, 659.25, 0.13, 0.4, 0.1)
    } else {
      // نغمة حضور مشرقة وناعمة (E5 -> A5)
      scheduleTone(ctx, 659.25, 0, 0.22, 0.1)
      scheduleTone(ctx, 880.0, 0.11, 0.42, 0.11)
    }
  } catch {
    // في حال منع المتصفح التشغيل الصوتي قبل التفاعل، لا نؤثر على الواجهة
  }
}
