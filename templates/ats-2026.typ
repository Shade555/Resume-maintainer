// ATS 2026 Gold Standard — Strict Single-Column Linear Typst Template for CommitCV
// Parser-Safe Guarantees:
// 1. Zero #table, zero #grid, zero #box containers, zero multi-column layouts, zero icons.
// 2. Header & Footer strictly none; Name & Contact live directly in document body.
// 3. Ligatures globally disabled (#set text(ligatures: false)) so fi/fl/ff extract cleanly as ASCII.
// 4. Pure linear top-to-bottom flow using #h(1fr) on split lines.
// 5. Adaptive section ordering via meta.careerStage ("entry" | "experienced").

#let data = json("resume.json")
#let font_size = float(sys.inputs.at("fontSize", default: "10"))
#let margin_v = float(sys.inputs.at("marginV", default: "0.5"))
#let margin_h = float(sys.inputs.at("marginH", default: "0.55"))
#let section_gap = float(sys.inputs.at("sectionGap", default: "4"))
#let item_gap = float(sys.inputs.at("itemGap", default: "2"))

#let meta = data.at("meta", default: (:))
#let career_stage = meta.at("careerStage", default: "entry")
#let black = rgb("#000000")

#set page(
  paper: "us-letter",
  margin: (top: margin_v * 1in, bottom: margin_v * 1in, left: margin_h * 1in, right: margin_h * 1in),
  header: none,
  footer: none,
)

#set text(
  font: ("Libertinus Serif", "New Computer Modern", "DejaVu Serif"),
  size: font_size * 1pt,
  fill: black,
  ligatures: false,
)

#set par(leading: 0.48em, justify: false)
#set list(marker: [•], indent: 8pt, body-indent: 5pt, spacing: 1.8pt)

#let months = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
#let month_map = (
  "january": "Jan", "jan": "Jan", "01": "Jan", "1": "Jan",
  "february": "Feb", "feb": "Feb", "02": "Feb", "2": "Feb",
  "march": "Mar", "mar": "Mar", "03": "Mar", "3": "Mar",
  "april": "Apr", "apr": "Apr", "04": "Apr", "4": "Apr",
  "may": "May", "05": "May", "5": "May",
  "june": "Jun", "jun": "Jun", "06": "Jun", "6": "Jun",
  "july": "Jul", "jul": "Jul", "07": "Jul", "7": "Jul",
  "august": "Aug", "aug": "Aug", "08": "Aug", "8": "Aug",
  "september": "Sep", "sept": "Sep", "sep": "Sep", "09": "Sep", "9": "Sep",
  "october": "Oct", "oct": "Oct", "10": "Oct",
  "november": "Nov", "nov": "Nov", "11": "Nov",
  "december": "Dec", "dec": "Dec", "12": "Dec",
)

#let normalize_date(raw) = {
  let d = str(raw).trim()
  if d == "" { "" }
  else if lower(d) == "present" or lower(d) == "current" { "Present" }
  else if d.contains("-") and d.len() >= 6 {
    let parts = d.split("-")
    let y = parts.at(0)
    let m = month_map.at(lower(parts.at(1)), default: parts.at(1))
    if y.len() == 4 { m + " " + y } else { d }
  } else if d.contains("/") and d.len() >= 6 {
    let parts = d.split("/")
    let m = month_map.at(lower(parts.at(0)), default: parts.at(0))
    let y = parts.at(1)
    if y.len() == 4 { m + " " + y } else { d }
  } else if d.contains(" ") {
    let parts = d.split(" ")
    let m = month_map.at(lower(parts.at(0)), default: parts.at(0))
    let y = parts.at(1, default: "")
    if y != "" { m + " " + y } else { m }
  } else {
    d
  }
}

#let format_range(start_raw, end_raw) = {
  let s = normalize_date(start_raw)
  let e = normalize_date(end_raw)
  if s != "" and e != "" { s + " – " + e }
  else if s != "" { s }
  else { e }
}

#let normalize_url(u) = {
  let s = str(u).trim()
  if s == "" { "" }
  else if s.starts-with("http://") or s.starts-with("https://") { s }
  else { "https://" + s }
}

#let clean_url_label(u) = {
  u.replace("https://", "").replace("http://", "").replace("www.", "").trim("/")
}

#let section_heading(title) = {
  v(section_gap * 1pt)
  [
    #text(size: 11pt, weight: "bold", tracking: 0pt, fill: black, title)
    #v(-8pt)
    #line(length: 100%, stroke: 0.6pt + black)
    #v(1.2pt)
  ]
}

// --- HEADER (In document body only) ---
#let basics = data.at("basics", default: (:))
#align(center)[
  #text(size: 18pt, weight: "bold", fill: black)[#basics.at("name", default: "Candidate Name")]
  #v(2pt)
  #let contacts = ()
  #if basics.at("location", default: "") != "" { contacts.push(basics.at("location")) }
  #if basics.at("email", default: "") != "" {
    let em = basics.at("email")
    contacts.push(link("mailto:" + em)[#em])
  }
  #if basics.at("phone", default: "") != "" { contacts.push(basics.at("phone")) }
  #if basics.at("github", default: "") != "" {
    let gh = basics.at("github")
    let gh_url = if gh.starts-with("http") { gh } else { "https://github.com/" + gh.trim("/") }
    let gh_label = if gh.starts-with("http") { clean_url_label(gh) } else { "github.com/" + gh.trim("/") }
    contacts.push(link(gh_url)[#gh_label])
  }
  #if basics.at("linkedin", default: "") != "" {
    let li = basics.at("linkedin")
    let li_url = if li.starts-with("http") { li } else { "https://linkedin.com/in/" + li.trim("/") }
    let li_label = if li.starts-with("http") { clean_url_label(li) } else { "linkedin.com/in/" + li.trim("/") }
    contacts.push(link(li_url)[#li_label])
  }
  #if basics.at("url", default: "") != "" {
    let u = basics.at("url")
    let full_u = if u.starts-with("http") { u } else { "https://" + u }
    contacts.push(link(full_u)[#clean_url_label(u)])
  }
  #if contacts.len() > 0 {
    text(size: (font_size - 0.5) * 1pt, fill: black)[#contacts.join(" | ")]
  }
]

// --- SECTION BUILDERS (Strictly zero tables / zero grids) ---
#let render_summary() = {
  let summary = basics.at("summary", default: "")
  if summary != "" {
    section_heading("SUMMARY")
    text(size: font_size * 1pt, fill: black)[#summary]
    v(item_gap * 1pt)
  }
}

#let render_education() = {
  let education = data.at("education", default: ())
  if education.len() > 0 {
    section_heading("EDUCATION")
    for edu in education {
      let degree = edu.at("studyType", default: "") + if edu.at("area", default: "") != "" { " in " + edu.at("area") } else { "" }
      let dates = format_range(edu.at("startDate", default: ""), edu.at("endDate", default: ""))
      let gpa = edu.at("gpa", default: "")
      let courses = edu.at("courses", default: ())
      [*#edu.at("institution", default: "")* #h(1fr) #dates #linebreak() _#degree _#if gpa != "" { [#h(1fr)_GPA: #gpa _] }]
      if courses.len() > 0 {
        linebreak()
        text(size: (font_size - 0.5) * 1pt)[*Relevant Coursework:* #courses.join(", ")]
      }
      v(item_gap * 1pt)
    }
  }
}

#let render_skills() = {
  let skills = data.at("skills", default: ())
  if skills.len() > 0 {
    section_heading("TECHNICAL SKILLS")
    for s in skills {
      let kw = s.at("keywords", default: ())
      if kw.len() > 0 {
        [*#s.at("category", default: "Skills"):* #kw.join(", ") \ ]
      }
    }
    v(item_gap * 1pt)
  }
}

#let render_projects() = {
  let projects = data.at("projects", default: ()).filter(p => p.at("visible", default: true))
  if projects.len() > 0 {
    section_heading("PROJECTS")
    for proj in projects {
      let stack = proj.at("techStack", default: ())
      let stack_str = if stack.len() > 0 { " | " + stack.join(", ") } else { "" }
      let right_parts = ()
      let d_range = format_range(proj.at("startDate", default: ""), proj.at("endDate", default: ""))
      if d_range != "" { right_parts.push(d_range) }
      if proj.at("url", default: "") != "" {
        let u = proj.at("url")
        right_parts.push(link(normalize_url(u))[#clean_url_label(u)])
      }
      [*#proj.at("name", default: "")*#if proj.at("subtitle", default: "") != "" { ", " + proj.at("subtitle") }#text(size: (font_size - 0.5) * 1pt)[_#stack_str _] #h(1fr) #text(size: (font_size - 0.8) * 1pt)[#right_parts.join(" | ")]]
      let highlights = proj.at("highlights", default: ())
      if highlights.len() > 0 {
        v(-2pt)
        for h in highlights {
          let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
          if txt != "" { [- #txt] }
        }
      }
      v(item_gap * 1pt)
    }
  }
}

#let render_work() = {
  let work = data.at("work", default: ())
  if work.len() > 0 {
    section_heading("WORK EXPERIENCE")
    for job in work {
      let dates = format_range(job.at("startDate", default: ""), job.at("endDate", default: "Present"))
      [*#job.at("position", default: "")* #h(1fr) #dates #linebreak() _#job.at("company", default: "")_#if job.at("location", default: "") != "" { [#h(1fr)_#job.at("location")_] }]
      let highlights = job.at("highlights", default: ())
      if highlights.len() > 0 {
        v(-2pt)
        for h in highlights {
          let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
          if txt != "" { [- #txt] }
        }
      }
      v(item_gap * 1pt)
    }
  }
}

#let render_leadership() = {
  let leadership = data.at("leadership", default: ())
  if leadership.len() > 0 {
    section_heading("LEADERSHIP & ACTIVITIES")
    for item in leadership {
      let dates = format_range(item.at("startDate", default: ""), item.at("endDate", default: ""))
      let org = if item.at("organization", default: "") != "" { ", " + item.at("organization") } else { "" }
      [- *#item.at("role", default: "")*#org #if dates != "" { [#h(1fr)#dates] } #if item.at("description", default: "") != "" { linebreak() + item.at("description") }]
    }
    v(item_gap * 1pt)
  }
}

#let render_certifications() = {
  let achievements = data.at("achievements", default: ())
  if achievements.len() > 0 {
    section_heading("CERTIFICATIONS & ACHIEVEMENTS")
    for a in achievements {
      let meta_parts = ()
      if a.at("issuer", default: "") != "" { meta_parts.push(a.at("issuer")) }
      if a.at("date", default: "") != "" { meta_parts.push(normalize_date(a.at("date"))) }
      let suffix = if meta_parts.len() > 0 { " (" + meta_parts.join(", ") + ")" } else { "" }
      let desc = if a.at("description", default: "") != "" { " — " + a.at("description") } else { "" }
      [- *#a.at("title", default: "")*#suffix#desc]
    }
  }
}

// --- ADAPTIVE CAREER-STAGE ORDERING ---
#render_summary()
#if career_stage == "experienced" {
  render_work()
  render_skills()
  render_projects()
  render_education()
} else {
  render_education()
  render_skills()
  render_projects()
  render_work()
}
#render_leadership()
#render_certifications()
