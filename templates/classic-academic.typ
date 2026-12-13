// Classic Academic — Navy-Ruled Executive ATS Typst Template (7 Core Sections)
// Inspired by clean Computer Modern / LaTeX resumes with native Typst sub-100ms compilation.

#let data = json("resume.json")
#let font_size = float(sys.inputs.at("fontSize", default: "9.2"))
#let margin_v = float(sys.inputs.at("marginV", default: "0.36"))
#let margin_h = float(sys.inputs.at("marginH", default: "0.46"))
#let section_gap = float(sys.inputs.at("sectionGap", default: "4.5"))
#let item_gap = float(sys.inputs.at("itemGap", default: "2.4"))
#let show_empty = data.at("meta", default: (:)).at("showEmptySections", default: true)

#let navy = rgb("#1b4b82")
#let link_blue = rgb("#1d4ed8")
#let muted = rgb("#525866")

#set page(
  paper: "us-letter",
  margin: (top: margin_v * 1in, bottom: margin_v * 1in, left: margin_h * 1in, right: margin_h * 1in),
)

#set text(
  font: ("Libertinus Serif", "New Computer Modern", "DejaVu Serif"),
  size: font_size * 1pt,
  fill: rgb("#111111"),
)

#set par(leading: 0.44em, justify: false)

#let section_heading(title) = {
  v(section_gap * 1pt)
  block(width: 100%, below: 3.5pt)[
    #text(size: (font_size + 1.2) * 1pt, weight: "bold", fill: navy, title)
    #v(-8.5pt)
    #line(length: 100%, stroke: 0.75pt + navy)
  ]
}

#let styled_link(label, url) = {
  if url != none and url != "" {
    link(url)[#text(fill: link_blue)[#underline(label)]]
  } else {
    label
  }
}

#let empty_hint(msg) = {
  text(size: (font_size - 0.8) * 1pt, fill: muted, style: "italic")[#msg]
  v(item_gap * 1pt)
}

// --- HEADER ---
#let basics = data.at("basics", default: (:))
#align(center)[
  #text(size: (font_size + 10) * 1pt, weight: "bold", fill: rgb("#111111"))[#basics.at("name", default: "Developer Name")]
  #v(3pt)
  #let row1 = ()
  #if basics.at("location", default: "") != "" { row1.push(basics.at("location")) }
  #if basics.at("phone", default: "") != "" { row1.push(basics.at("phone")) }
  #if basics.at("email", default: "") != "" { row1.push(styled_link(basics.at("email"), "mailto:" + basics.at("email"))) }
  #if row1.len() > 0 {
    text(size: (font_size - 0.6) * 1pt)[#row1.join("   |   ")]
  }
  #let row2 = ()
  #if basics.at("linkedin", default: "") != "" {
    let li = basics.at("linkedin")
    let li_url = if li.starts-with("http") { li } else { "https://linkedin.com/in/" + li.trim("/") }
    row2.push(styled_link("LinkedIn", li_url))
  }
  #if basics.at("github", default: "") != "" {
    let gh = basics.at("github")
    let gh_url = if gh.starts-with("http") { gh } else { "https://github.com/" + gh.trim("/") }
    row2.push(styled_link("GitHub", gh_url))
  }
  #if basics.at("url", default: "") != "" {
    let u = basics.at("url")
    row2.push(styled_link("Portfolio", u))
  }
  #if row2.len() > 0 {
    linebreak()
    v(-2pt)
    text(size: (font_size - 0.5) * 1pt)[#row2.join("   |   ")]
  }
]

// --- 1. PROFESSIONAL SUMMARY ---
#let summary = basics.at("summary", default: "")
#if summary != "" or show_empty {
  section_heading("Professional Summary")
  if summary != "" {
    text(size: (font_size - 0.2) * 1pt)[#summary]
    v(1pt)
  } else {
    empty_hint("Add a concise 2-3 sentence summary in Studio or re-run AI synthesis.")
  }
}

// --- 2. EDUCATION ---
#let education = data.at("education", default: ())
#if education.len() > 0 or show_empty {
  section_heading("Education")
  if education.len() == 0 {
    empty_hint("Import your LinkedIn PDF/ZIP or existing Resume PDF in Studio to populate Education (Degree, Institution, CGPA).")
  } else {
    for edu in education {
      grid(
        columns: (1fr, auto),
        gutter: 8pt,
        [*#edu.at("institution", default: "")*],
        [*#edu.at("startDate", default: "") -- #edu.at("endDate", default: "")*],
      )
      v(-4pt)
      let degree_line = edu.at("studyType", default: "") + if edu.at("area", default: "") != "" { " " + edu.at("area") } else { "" }
      let gpa = edu.at("gpa", default: "")
      grid(
        columns: (1fr, auto),
        gutter: 8pt,
        [#degree_line],
        if gpa != "" { [CGPA / GPA: #gpa] } else { [] },
      )
      v(item_gap * 1pt)
    }
  }
}

// --- 3. EXPERIENCE ---
#let work = data.at("work", default: ())
#if work.len() > 0 or show_empty {
  section_heading("Experience")
  if work.len() == 0 {
    empty_hint("Import LinkedIn Save-to-PDF / Archive ZIP or add internships & roles in Studio -> Work.")
  } else {
    for job in work {
      grid(
        columns: (1fr, auto),
        gutter: 8pt,
        [*#job.at("company", default: "")*],
        [*#job.at("startDate", default: "") -- #job.at("endDate", default: "Present")*],
      )
      v(-4pt)
      grid(
        columns: (1fr, auto),
        gutter: 8pt,
        [_#job.at("position", default: "")_],
        [_#job.at("location", default: "")_],
      )
      let highlights = job.at("highlights", default: ())
      if highlights.len() > 0 {
        v(-2pt)
        set list(indent: 8pt, body-indent: 5pt, spacing: 2pt)
        for h in highlights {
          let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
          if txt != "" { [- #txt] }
        }
      }
      v(item_gap * 1pt)
    }
  }
}

// --- 4. PROJECTS ---
#let projects = data.at("projects", default: ()).filter(p => p.at("visible", default: true))
#if projects.len() > 0 or show_empty {
  section_heading("Projects")
  if projects.len() == 0 {
    empty_hint("Sync a GitHub profile or add technical projects in Studio -> Projects.")
  } else {
    for proj in projects {
      let sub = proj.at("subtitle", default: "")
      let title_text = if sub != none and sub != "" {
        proj.at("name", default: "") + ", " + sub
      } else {
        proj.at("name", default: "")
      }
      let right_parts = ()
      let metrics = proj.at("metrics", default: (:))
      if metrics != none and metrics.at("stars", default: 0) != none and metrics.at("stars", default: 0) > 0 {
        right_parts.push(str(metrics.at("stars")) + "★")
      }
      if proj.at("url", default: "") != "" {
        right_parts.push(styled_link("GitHub", proj.at("url")))
      }
      grid(
        columns: (1fr, auto),
        gutter: 8pt,
        [*#title_text*],
        text(size: (font_size - 0.8) * 1pt)[#right_parts.join(" · ")],
      )
      let stack = proj.at("techStack", default: ())
      if stack.len() > 0 {
        v(-5pt)
        text(size: (font_size - 0.6) * 1pt, style: "italic", fill: rgb("#2b313c"))[#stack.join("  •  ")]
      }
      let highlights = proj.at("highlights", default: ())
      if highlights.len() > 0 {
        v(-2pt)
        set list(indent: 8pt, body-indent: 5pt, spacing: 2pt)
        for h in highlights {
          let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
          if txt != "" { [- #txt] }
        }
      }
      v(item_gap * 1pt)
    }
  }
}

// --- 5. LEADERSHIP & ACTIVITIES ---
#let leadership = data.at("leadership", default: ())
#if leadership.len() > 0 or show_empty {
  section_heading("Leadership & Activities")
  if leadership.len() == 0 {
    empty_hint("Add club roles, open-source maintainership, or hackathons in Studio -> Lead.")
  } else {
    set list(indent: 8pt, body-indent: 5pt, spacing: 2.5pt)
    for item in leadership {
      let heading = [*#item.at("role", default: "")*#if item.at("organization", default: "") != "" { ", " + item.at("organization") }]
      let date_span = if item.at("startDate", default: "") != "" {
        item.at("startDate") + " -- " + item.at("endDate", default: "Present")
      } else {
        item.at("endDate", default: "")
      }
      let desc = item.at("description", default: "")
      [
        - #grid(
            columns: (1fr, auto),
            gutter: 8pt,
            heading,
            [_#date_span _],
          )
          #if desc != "" {
            v(-4pt)
            text(size: (font_size - 0.4) * 1pt)[#desc]
          }
      ]
    }
    v(1pt)
  }
}

// --- 6. TECHNICAL SKILLS ---
#let skills = data.at("skills", default: ())
#if skills.len() > 0 or show_empty {
  section_heading("Technical Skills")
  if skills.len() == 0 {
    empty_hint("Sync GitHub dependencies or add grouped skills in Studio -> Skills.")
  } else {
    set par(leading: 0.44em)
    for s in skills {
      let kw = s.at("keywords", default: ())
      if kw.len() > 0 {
        [*#s.at("category", default: "Skills")*]
        v(-5pt)
        text(size: (font_size - 0.3) * 1pt)[#kw.join("  •  ")]
        v(2pt)
      }
    }
  }
}

// --- 7. CERTIFICATIONS ---
#let achievements = data.at("achievements", default: ())
#if achievements.len() > 0 or show_empty {
  section_heading("Certifications")
  if achievements.len() == 0 {
    empty_hint("Add cloud/AI certifications or competition honors in Studio -> Certs.")
  } else {
    set par(leading: 0.45em)
    for a in achievements {
      let meta = ()
      if a.at("issuer", default: "") != "" { meta.push(a.at("issuer")) }
      if a.at("date", default: "") != "" { meta.push(a.at("date")) }
      let suffix = if meta.len() > 0 { "  (" + meta.join(", ") + ")" } else { "" }
      [#a.at("title", default: "")#text(fill: muted)[#suffix] \ ]
    }
  }
}
