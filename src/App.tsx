import { useEffect, useState } from "react";
import { OutLink } from "./OutLink";
import { PhoneShot } from "./PhoneShot";
import { featured, jobs, links, more, skills, type Featured } from "./data";

const nav = [
  ["projects", "Projects"],
  ["experience", "Experience"],
  ["about", "About"],
  ["skills", "Skills"],
  ["contact", "Contact"],
] as const;

/** Fades each `.reveal` element up the first time it scrolls into view. */
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>(".reveal");
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
}

/** The id of the section currently under the nav bar. */
function useActiveSection() {
  const [active, setActive] = useState("");
  useEffect(() => {
    const ids = nav.map(([id]) => id);
    const update = () => {
      let current = "";
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.35) current = id;
      }
      setActive(current);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return active;
}

function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <header className="section-head reveal">
      <p className="eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {sub && <p className="section-sub">{sub}</p>}
    </header>
  );
}

function Flow({ flow }: { flow: NonNullable<Featured["flow"]> }) {
  return (
    <figure className="flow">
      <ol style={{ ["--n" as string]: flow.steps.length }}>
        {flow.steps.map((s, i) => (
          <li key={s.title} style={{ ["--i" as string]: i }}>
            <span className="flow-num">{String(i + 1).padStart(2, "0")}</span>
            <strong>{s.title}</strong>
            <span className="flow-note">{s.note}</span>
          </li>
        ))}
      </ol>
      <figcaption>{flow.caption}</figcaption>
    </figure>
  );
}

function ProjectCard({ p, index }: { p: Featured; index: number }) {
  return (
    <article className={`project reveal ${p.image ? "has-image" : ""}`} id={`p-${p.id}`}>
      <div className="project-main">
        <div className="project-meta">
          <span className="project-index">{String(index + 1).padStart(2, "0")}</span>
          <span className="project-name">{p.name}</span>
          {p.tag && <span className="chip chip-live">{p.tag}</span>}
          <span className="dot" aria-hidden>·</span>
          <span>{p.kind}</span>
          <span className="dot" aria-hidden>·</span>
          <span>{p.when}</span>
        </div>
        <h3>{p.headline}</h3>
        {p.body.map((t, i) => (
          <p key={i} className="project-body">
            {t}
          </p>
        ))}
        {p.stats && (
          <dl className="stats">
            {p.stats.map((s) => (
              <div key={s.label}>
                <dt>{s.label}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <ul className="tags" aria-label="Built with">
          {p.stack.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <div className="project-links">
          <OutLink to={p.repo} className="text-link">
            Code ↗
          </OutLink>
          {p.live && (
            <OutLink to={p.live} className="text-link">
              Live site ↗
            </OutLink>
          )}
        </div>
      </div>
      {(p.image || p.flow) && (
        <div className="project-side">
          {p.image && (
            <PhoneShot src={p.image} alt={`${p.name} screenshot`} demo={p.demo} />
          )}
          {p.flow && <Flow flow={p.flow} />}
        </div>
      )}
    </article>
  );
}

export function App() {
  useReveal();
  const active = useActiveSection();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>

      <nav className={`nav ${scrolled ? "is-scrolled" : ""} ${menu ? "is-open" : ""}`} aria-label="Main">
        <div className="nav-inner">
          <a href="#top" className="brand" onClick={() => setMenu(false)}>
            Michael Kokaly
          </a>
          <button className="menu-btn" aria-expanded={menu} aria-controls="nav-links" onClick={() => setMenu((m) => !m)}>
            <span className="sr">Menu</span>
            <span aria-hidden className="burger" />
          </button>
          <div className="nav-links" id="nav-links">
            {nav.map(([id, label]) => (
              <a key={id} href={`#${id}`} className={active === id ? "is-active" : ""} onClick={() => setMenu(false)}>
                {label}
              </a>
            ))}
            <OutLink to={links.resume} className="nav-cta">
              Resume
            </OutLink>
          </div>
        </div>
      </nav>

      <main id="content">
        <section className="hero" id="top">
          <div className="wrap">
            <p className="status reveal">
              Open to SWE internships for Summer 2027
            </p>
            <h1 className="reveal">
              I build backends, APIs <span className="soft">and the apps on top of them.</span>
            </h1>
            <p className="lede reveal">
              <span className="hl">Computer Science at UIC. Software Engineering Intern at Mylon Education</span>, where I'm building an AI assistant
              that answers HR policy questions and cites its sources. On my own time I build things like a live flight
              tracker and a Redis-compatible database.
            </p>
            <div className="ctas reveal">
              <a href="#projects" className="btn btn-primary">
                View projects
              </a>
              <a href="#contact" className="btn btn-ghost">
                Get in touch
              </a>
            </div>
            <p className="hero-meta reveal">
              <span>Chicago, IL</span>
              <span className="dot" aria-hidden>·</span>
              <OutLink to={links.github}>GitHub</OutLink>
              <span className="dot" aria-hidden>·</span>
              <OutLink to={links.linkedin}>LinkedIn</OutLink>
              <span className="dot" aria-hidden>·</span>
              <OutLink to={links.resume}>Resume</OutLink>
            </p>
          </div>
        </section>

        <section className="section" id="projects">
          <div className="wrap">
            <SectionHead
              eyebrow="Featured projects"
              title="Things I've built and shipped."
              sub="Strongest first. Each one has its code on GitHub, and most are live."
            />
            <div className="projects">
              {featured.map((p, i) => (
                <ProjectCard key={p.id} p={p} index={i} />
              ))}
            </div>

            <h3 className="more-title reveal">More from GitHub</h3>
            <ul className="more">
              {more.map((m) => (
                <li key={m.name} className="reveal">
                  <OutLink to={m.repo} className="more-card">
                    <span className="more-lang">{m.lang}</span>
                    <strong>{m.name}</strong>
                    <span>{m.blurb}</span>
                    <span className="more-arrow" aria-hidden>
                      ↗
                    </span>
                  </OutLink>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section alt" id="experience">
          <div className="wrap">
            <SectionHead eyebrow="Experience" title="Where I've worked." />
            <ol className="timeline">
              {jobs.map((j) => (
                <li key={j.company} className="job reveal">
                  <div className="job-when">
                    <span>{j.when}</span>
                    <span className="job-where">{j.where}</span>
                    {j.now && <span className="chip chip-live">Now</span>}
                  </div>
                  <div className="job-body">
                    <p className="job-company">{j.company}</p>
                    <h3>{j.role}</h3>
                    <ul>
                      {j.points.map((pt) => (
                        <li key={pt}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section" id="about">
          <div className="wrap">
            <SectionHead eyebrow="About" title="I like knowing what's under the hood." />
            <div className="about">
              <div className="about-text reveal">
                <p>
                  I'm a <span className="hl">Computer Science</span> student in the{" "}
                  <span className="hl">Honors College</span> at the{" "}
                  <span className="hl">University of Illinois Chicago</span>. I like
                  building the whole thing: the database, the service in front of it, and the page people actually use.
                  When something is slow I'd rather profile it than guess.
                </p>
                <p>
                  Away from the keyboard I dance and coach on a Dabke team, play piano, lift, and play a lot of ping pong
                  and chess. I speak English and Arabic fluently and some Spanish.
                </p>
              </div>
              <aside className="card edu reveal">
                <p className="eyebrow">Education</p>
                <h3>University of Illinois Chicago</h3>
                <p>B.S. Computer Science, Honors College</p>
                <dl className="edu-facts">
                  <div>
                    <dt>Graduating</dt>
                    <dd>May 2028</dd>
                  </div>
                  <div>
                    <dt>GPA</dt>
                    <dd>3.83</dd>
                  </div>
                </dl>
                <p className="edu-course">
                  Data Structures &amp; Algorithms · Software Design · Systems Programming · Computer Architecture ·
                  Object-Oriented Design
                </p>
              </aside>
            </div>
          </div>
        </section>

        <section className="section alt" id="skills">
          <div className="wrap">
            <SectionHead eyebrow="Skills" title="What I work with." />
            <div className="skills">
              {skills.map(([group, items]) => (
                <div key={group} className="card skill reveal">
                  <h3>{group}</h3>
                  <ul>
                    {items.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section contact" id="contact">
          <div className="wrap">
            <p className="eyebrow reveal">Contact</p>
            <h2 className="contact-title reveal">Let's build something together.</h2>
            <p className="section-sub reveal">
              I'm looking for software engineering internships. If you have a role, a project or a question, my inbox
              is open.
            </p>
            <a className="contact-email reveal" href={`mailto:${links.email}`}>
              {links.email}
            </a>
            <div className="ctas reveal">
              <OutLink to={links.linkedin} className="btn btn-ghost">
                LinkedIn
              </OutLink>
              <OutLink to={links.github} className="btn btn-ghost">
                GitHub
              </OutLink>
              <OutLink to={links.resume} className="btn btn-ghost">
                Resume
              </OutLink>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap footer-inner">
          <p>© {new Date().getFullYear()} Michael Kokaly</p>
          <nav aria-label="Footer">
            {nav.map(([id, label]) => (
              <a key={id} href={`#${id}`}>
                {label}
              </a>
            ))}
          </nav>
        </div>
      </footer>
    </>
  );
}
