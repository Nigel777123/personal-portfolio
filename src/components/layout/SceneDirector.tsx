import { useLayoutEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLenis } from 'lenis/react'

gsap.registerPlugin(ScrollTrigger)

/** One owner for scene transforms; all timelines revert on pause and breakpoint changes. */
export function SceneDirector({ disabled, projectKey }: { disabled: boolean; projectKey: string }) {
  const lenis = useLenis(ScrollTrigger.update)

  useLayoutEffect(() => {
    if (!lenis) return
    const previous = lenis.options.smoothWheel
    lenis.options.smoothWheel = !disabled
    return () => { lenis.options.smoothWheel = previous }
  }, [disabled, lenis])

  useLayoutEffect(() => {
    if (disabled) return
    const media = gsap.matchMedia()
    media.add({ desktop: '(min-width: 1101px)', mobile: '(max-width: 1100px)' }, context => {
      const desktop = !!context.conditions?.desktop
      const reveal = (target: string | Element | Element[], from: gsap.TweenVars, trigger: string | Element, start = 'top 90%', end = 'top 55%') => gsap.fromTo(target, from, {
        opacity: 1, x: 0, y: 0, scale: 1, rotation: 0, clipPath: 'inset(0% 0% 0% 0%)',
        ease: 'none', scrollTrigger: { trigger, start, end, scrub: .35, invalidateOnRefresh: true },
      })

      const hero = gsap.timeline({ scrollTrigger: { trigger: '.cinematic-intro', start: 'top top', end: 'bottom bottom', scrub: .45 } })
      hero.fromTo('.hero-name-first', { xPercent: 0, opacity: 1 }, { xPercent: -12, opacity: 0, duration: .3 }, .04)
        .fromTo('.hero-name-last', { xPercent: 0, opacity: 1 }, { xPercent: 10, opacity: 0, duration: .3 }, .08)
        .fromTo('.hero-content .eyebrow, .hero-intro, .hero-actions', { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -25, duration: .2 }, .08)
        .fromTo('.film-title', { autoAlpha: 0, clipPath: 'inset(0 100% 0 0)', y: 25 }, { autoAlpha: 1, clipPath: 'inset(0 0% 0 0)', y: 0, duration: .25 }, .32)
        .to('.film-title', { autoAlpha: 0, y: -30, duration: .18 }, .8)
        .fromTo('.cinematic-world', { '--letterbox': '0%' }, { '--letterbox': '6%', duration: .35 }, 0)
        .to('.cinematic-world', { '--letterbox': '0%', duration: .2 }, .8)

      gsap.fromTo('.performance-grid', { '--grid-progress': 0 }, { '--grid-progress': 1, ease: 'none', scrollTrigger: { trigger: '.performance-grid', start: 'top 90%', end: 'bottom 65%', scrub: .3 } })
      gsap.utils.toArray<HTMLElement>('.performance-sector').forEach((sector, i) => {
        reveal(sector, { opacity: .35, y: 18 + i * 5 }, sector, `top ${94 - i * 3}%`, 'top 64%')
      })

      reveal('.portrait-wrap', { clipPath: 'inset(0% 48% 0% 48%)' }, '.portrait-wrap', 'top 88%', 'top 30%')
      gsap.fromTo('.portrait-wrap img', { scale: 1.16 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.about-layout', start: 'top bottom', end: 'bottom 35%', scrub: .5 } })
      reveal('.about-copy h2', { y: 45, clipPath: 'inset(0% 0% 100% 0%)' }, '.about-copy')
      gsap.utils.toArray<HTMLElement>('.about-copy p, .capability-row').forEach(el => reveal(el, { opacity: .15, y: 24 }, el))
      gsap.fromTo('.toolkit', { '--scan': '0%' }, { '--scan': '100%', ease: 'none', scrollTrigger: { trigger: '.toolkit', start: 'top 90%', end: 'bottom 50%', scrub: .4 } })
      gsap.fromTo('.toolkit > div > span', { opacity: .2, y: 18 }, { opacity: 1, y: 0, stagger: .08, ease: 'none', scrollTrigger: { trigger: '.toolkit', start: 'top 85%', end: 'bottom 55%', scrub: .35 } })

      gsap.utils.toArray<HTMLElement>('.section-label').forEach(el => reveal(el, { clipPath: 'inset(0% 100% 0% 0%)' }, el, 'top 94%', 'top 72%'))
      reveal('.projects .section-title-row', { y: 40, opacity: .2 }, '.projects')

      const manifesto = gsap.timeline({ scrollTrigger: { trigger: '.manifesto', start: 'top 95%', end: 'top 20%', scrub: .4 } })
      manifesto.fromTo('.manifesto', { clipPath: 'inset(0 7% 0 7%)' }, { clipPath: 'inset(0 0% 0 0%)', duration: 1 })
        .fromTo('.manifesto h2', { xPercent: -9, opacity: .25 }, { xPercent: 0, opacity: 1, duration: 1 }, 0)
        .fromTo('.manifesto-mark', { rotation: -35, scale: .6 }, { rotation: 0, scale: 1, duration: 1 }, 0)

      gsap.fromTo('.experience-list', { '--race-progress': 0 }, { '--race-progress': 1, ease: 'none', scrollTrigger: { trigger: '.experience-list', start: 'top 75%', end: 'bottom 65%', scrub: .3 } })
      gsap.utils.toArray<HTMLElement>('.experience-item').forEach(item => {
        reveal(item, { x: desktop ? 36 : 16, opacity: .2 }, item, 'top 88%', 'top 60%')
        ScrollTrigger.create({ trigger: item, start: 'top 70%', end: 'bottom 55%', toggleClass: 'is-current' })
      })
      reveal('.experience-layout > div:first-child', { y: 40, opacity: .2 }, '.experience-layout')

      gsap.fromTo('.contact', { '--signal-progress': 0 }, { '--signal-progress': 1, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top 95%', end: 'top 40%', scrub: .6 } })
      reveal('.contact h2', { y: 55, clipPath: 'inset(0% 0% 100% 0%)' }, '.contact h2', 'top 94%', 'top 45%')
      reveal('.contact-bottom', { y: 25, opacity: .15 }, '.contact-bottom', 'top 96%', 'top 76%')
      gsap.fromTo('.site-footer', { '--finish-progress': 0 }, { '--finish-progress': 1, ease: 'none', scrollTrigger: { trigger: '.site-footer', start: 'top bottom', end: 'bottom bottom', scrub: .3 } })
    })
    return () => media.revert()
  }, [disabled])

  // The gallery owns its pin separately so filtering does not rebuild every scene.
  useLayoutEffect(() => {
    if (disabled) return
    const media = gsap.matchMedia()
    media.add({ wide: '(min-width: 1101px) and (min-height: 800px)', compact: '(max-width: 1100px), (max-height: 799px)' }, context => {
      const section = document.querySelector<HTMLElement>('#projects')!
      const track = section.querySelector<HTMLElement>('.projects-grid')!
      const cards = [...track.querySelectorAll<HTMLElement>('.project-card')]
      if (!context.conditions?.wide || cards.length < 2) {
        cards.forEach(card => gsap.fromTo(card.querySelector('.project-preview'), { y: 35, scale: .95 }, {
          y: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: card, start: 'top 92%', end: 'top 45%', scrub: .35 },
        }))
        return
      }
      section.classList.add('garage-horizontal')
      const distance = () => Math.max(0, track.scrollWidth - track.clientWidth)
      const tween = gsap.to(cards, {
        x: () => -distance(), ease: 'none',
        scrollTrigger: { trigger: section, start: 'top 65px', end: () => `+=${distance() + 150}`, pin: true, scrub: .55, invalidateOnRefresh: true, anticipatePin: 1 },
      })
      cards.forEach((card, index) => {
        if (!index) return
        gsap.fromTo(card.querySelector('.project-preview'), { rotation: 2, scale: .94 }, {
          rotation: 0, scale: 1, ease: 'none',
          scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left 95%', end: 'left 25%', scrub: true },
        })
      })
      // Keyboard navigation must bring offscreen project links into view.
      const focus = (event: FocusEvent) => {
        const card = (event.target as HTMLElement).closest<HTMLElement>('.project-card')
        const trigger = tween.scrollTrigger
        if (!card || !trigger) return
        const position = trigger.start + Math.min(1, (card.offsetLeft - cards[0].offsetLeft) / Math.max(1, distance())) * (trigger.end - trigger.start)
        if (lenis) lenis.scrollTo(position, { immediate: true })
        else window.scrollTo({ top: position, behavior: 'instant' })
      }
      track.addEventListener('focusin', focus)
      const navigate = (event: MouseEvent) => {
        const anchor = (event.target as Element).closest('a[href="#projects"]')
        if (!anchor || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        event.stopPropagation()
        const destination = tween.scrollTrigger!.start
        if (lenis) lenis.scrollTo(destination)
        else window.scrollTo({ top: destination, behavior: 'smooth' })
      }
      document.addEventListener('click', navigate, true)
      return () => {
        const trigger = tween.scrollTrigger
        const wasInsideGallery = trigger && window.scrollY >= trigger.start && window.scrollY <= trigger.end
        track.removeEventListener('focusin', focus)
        document.removeEventListener('click', navigate, true)
        section.classList.remove('garage-horizontal')
        if (wasInsideGallery) {
          const destination = section.getBoundingClientRect().top + window.scrollY - 65
          if (lenis) lenis.scrollTo(destination, { immediate: true })
          else window.scrollTo({ top: destination, behavior: 'instant' })
        }
      }
    })
    ScrollTrigger.refresh()
    return () => media.revert()
  }, [disabled, projectKey, lenis])

  return null
}
