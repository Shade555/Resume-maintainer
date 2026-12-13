// Jake's Resume — ATS-Safe Typst Template for CommitCV
// Reads canonical resume data from /resume.json and optional layout overrides from sys.inputs

#let data = json("resume.json")
#let font_size = float(sys.inputs.at("fontSize", default: "10.2"))
#let margin_v = float(sys.inputs.at("marginV", default: "0.42"))
#let margin_h = float(sys.inputs.at("marginH", default: "0.48"))
#let section_gap = float(sys.inputs.at("sectionGap", default: "6"))
#let item_gap = float(sys.inputs.at("itemGap", default: "3.5"))
#let show_empty = data.at("meta", default: (:)).at("showEmptySections", default: true)

#set page(
  paper: "us-letter",
  margin: (top: margin_v * 1in, bottom: margin_v * 1in, left: margin_h * 1in, right: margin_h * 1in),
)

#set text(
  font: ("Libertinus Serif", "New Computer Modern", "DejaVu Serif"),
  size: font_size * 1pt,
  fill: rgb("#111111"),
)

#set par(leading: 0.52em, justify: false)

#let section_heading(title) = {
  v(section_gap * 1pt)
  text(size: (font_size + 1.2) * 1pt, weight: "bold", tracking: 0.4pt, upper(title))
  v(-7pt)
  line(length: 100%, stroke: 0.65pt + rgb("#222222"))
  v(2pt)
}

#let clean_link(label, url) = {
  if url != none and url != "" {
    link(url)[#underline(label)]
  } else {
    label
  }
}

// --- HEADER ---
#let basics = data.at("basics", default: (:))
#align(center)[
  #text(size: (font_size + 9.5) * 1pt, weight: "bold")[#basics.at("name", default: "Developer Name")]
  #v(2pt)
  #let contact_parts = ()
  #if basics.at("location", default: "") != "" { contact_parts.push(basics.at("location")) }
  #if basics.at("phone", default: "") != "" { contact_parts.push(basics.at("phone")) }
  #if basics.at("email", default: "") != "" { contact_parts.push(clean_link(basics.at("email"), "mailto:" + basics.at("email"))) }
  #if basics.at("github", default: "") != "" {
    let gh = basics.at("github")
    let gh_url = if gh.starts-with("http") { gh } else { "https://github.com/" + gh.trim("/") }
    let gh_label = if gh.starts-with("http") { gh.replace("https://", "").replace("http://", "") } else { "github.com/" + gh.trim("/") }
    contact_parts.push(clean_link(gh_label, gh_url))
  }
  #if basics.at("linkedin", default: "") != "" {
    let li = basics.at("linkedin")
    let li_url = if li.starts-with("http") { li } else { "https://linkedin.com/in/" + li.trim("/") }
    let li_label = if li.starts-with("http") { li.replace("https://", "").replace("http://", "") } else { "linkedin.com/in/" + li.trim("/") }
    contact_parts.push(clean_link(li_label, li_url))
  }
  #if basics.at("url", default: "") != "" {
    let u = basics.at("url")
    contact_parts.push(clean_link(u.replace("https://", "").replace("http://", ""), u))
  }
  #text(size: (font_size - 0.8) * 1pt)[#contact_parts.join("  |  ")]
]

#if basics.at("summary", default: "") != "" or show_empty {
  section_heading("Professional Summary")
  if basics.at("summary", default: "") != "" {
    text(size: (font_size - 0.3) * 1pt)[#basics.at("summary")]
  } else {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Add a 2-3 sentence summary in Studio or re-run AI synthesis.]
  }
}

// --- EDUCATION ---
#let education = data.at("education", default: ())
#if education.len() > 0 or show_empty {
  section_heading("Education")
  if education.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Import LinkedIn PDF/ZIP or existing Resume PDF in Studio to populate Education.]
    v(item_gap * 1pt)
  } else {
  for edu in education {
    grid(
      columns: (1fr, auto),
      gutter: 8pt,
      [*#edu.at("institution", default: "")*],
      [#edu.at("startDate", default: "") -- #edu.at("endDate", default: "")],
    )
    v(-4pt)
    let degree_line = edu.at("studyType", default: "") + if edu.at("area", default: "") != "" { " in " + edu.at("area") } else { "" }
    let gpa = edu.at("gpa", default: "")
    grid(
      columns: (1fr, auto),
      gutter: 8pt,
      [_#degree_line _],
      if gpa != "" { [_GPA: #gpa _] } else { [] },
    )
    let courses = edu.at("courses", default: ())
    if courses.len() > 0 {
      v(-4pt)
      text(size: (font_size - 0.8) * 1pt)[_Relevant Coursework:_ #courses.join(", ")]
    }
    v(item_gap * 1pt)
  }
  }
}

// --- EXPERIENCE ---
#let work = data.at("work", default: ())
#if work.len() > 0 or show_empty {
  section_heading("Experience")
  if work.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Import LinkedIn PDF/ZIP or add Experience in Studio -> Work.]
    v(item_gap * 1pt)
  } else {
  for job in work {
    grid(
      columns: (1fr, auto),
      gutter: 8pt,
      [*#job.at("position", default: "")*],
      [#job.at("startDate", default: "") -- #job.at("endDate", default: "Present")],
    )
    v(-4pt)
    grid(
      columns: (1fr, auto),
      gutter: 8pt,
      [_#job.at("company", default: "")_],
      [_#job.at("location", default: "")_],
    )
    let highlights = job.at("highlights", default: ())
    if highlights.len() > 0 {
      v(-2pt)
      set list(indent: 8pt, body-indent: 5pt, spacing: 2.5pt)
      for h in highlights {
        let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
        if txt != "" { [- #txt] }
      }
    }
    v(item_gap * 1pt)
  }
  }
}

// --- PROJECTS ---
#let projects = data.at("projects", default: ()).filter(p => p.at("visible", default: true))
#if projects.len() > 0 or show_empty {
  section_heading("Projects")
  if projects.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Sync a GitHub profile or add projects in Studio -> Projects.]
    v(item_gap * 1pt)
  } else {
  for proj in projects {
    let sub = proj.at("subtitle", default: "")
    let title_str = if sub != none and sub != "" { proj.at("name", default: "") + ", " + sub } else { proj.at("name", default: "") }
    let stack = proj.at("techStack", default: ())
    let stack_str = if stack.len() > 0 { " | " + stack.join(", ") } else { "" }
    let title_block = [*#title_str*#text(size: (font_size - 0.6) * 1pt)[_#stack_str _]]
    let right_parts = ()
    let metrics = proj.at("metrics", default: (:))
    if metrics != none and metrics.at("stars", default: 0) != none and metrics.at("stars", default: 0) > 0 {
      right_parts.push(str(metrics.at("stars")) + "★")
    }
    if proj.at("url", default: "") != "" {
      right_parts.push(clean_link("GitHub", proj.at("url")))
    }
    grid(
      columns: (1fr, auto),
      gutter: 8pt,
      title_block,
      [#right_parts.join(" · ")],
    )
    let highlights = proj.at("highlights", default: ())
    if highlights.len() > 0 {
      v(-2pt)
      set list(indent: 8pt, body-indent: 5pt, spacing: 2.5pt)
      for h in highlights {
        let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
        if txt != "" { [- #txt] }
      }
    }
    v(item_gap * 1pt)
  }
  }
}

// --- LEADERSHIP & ACTIVITIES ---
#let leadership = data.at("leadership", default: ())
#if leadership.len() > 0 or show_empty {
  section_heading("Leadership & Activities")
  if leadership.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Add organization leadership, mentoring, or OSS maintainership in Studio -> Lead.]
    v(item_gap * 1pt)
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
        - #grid(columns: (1fr, auto), gutter: 8pt, heading, [_#date_span _])
          #if desc != "" {
            v(-4pt)
            text(size: (font_size - 0.4) * 1pt)[#desc]
          }
      ]
    }
    v(1pt)
  }
}

// --- TECHNICAL SKILLS ---
#let skills = data.at("skills", default: ())
#if skills.len() > 0 or show_empty {
  section_heading("Technical Skills")
  if skills.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Add technical skills in Studio -> Skills.]
  } else {
    set par(leading: 0.48em)
    for s in skills {
      let kw = s.at("keywords", default: ())
      if kw.len() > 0 {
        [*#s.at("category", default: "Skills"):* #kw.join(", ") \ ]
      }
    }
  }
}

// --- CERTIFICATIONS ---
#let achievements = data.at("achievements", default: ())
#if achievements.len() > 0 or show_empty {
  section_heading("Certifications")
  if achievements.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Add certifications & awards in Studio -> Certs.]
  } else {
    set list(indent: 8pt, body-indent: 5pt, spacing: 2.5pt)
    for a in achievements {
      let meta = ()
      if a.at("issuer", default: "") != "" { meta.push(a.at("issuer")) }
      if a.at("date", default: "") != "" { meta.push(a.at("date")) }
      let suffix = if meta.len() > 0 { " (" + meta.join(", ") + ")" } else { "" }
      let desc = if a.at("description", default: "") != "" { " — " + a.at("description") } else { "" }
      [- *#a.at("title", default: "")*#suffix#desc]
    }
  }
}
