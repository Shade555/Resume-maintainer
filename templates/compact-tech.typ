// Compact Tech — High-Density Senior/Full-Stack ATS Typst Template for CommitCV

#let data = json("resume.json")
#let font_size = float(sys.inputs.at("fontSize", default: "9.5"))
#let margin_v = float(sys.inputs.at("marginV", default: "0.38"))
#let margin_h = float(sys.inputs.at("marginH", default: "0.42"))
#let section_gap = float(sys.inputs.at("sectionGap", default: "5.5"))
#let item_gap = float(sys.inputs.at("itemGap", default: "3"))

#set page(
  paper: "us-letter",
  margin: (top: margin_v * 1in, bottom: margin_v * 1in, left: margin_h * 1in, right: margin_h * 1in),
)

#set text(
  font: ("Libertinus Serif", "New Computer Modern", "DejaVu Serif"),
  size: font_size * 1pt,
  fill: rgb("#111111"),
)

#set par(leading: 0.48em)

#let section_heading(title) = {
  v(section_gap * 1pt)
  box(width: 100%, inset: (bottom: 2pt), stroke: (bottom: 0.75pt + rgb("#111111")))[
    #text(size: (font_size + 0.6) * 1pt, weight: "bold", tracking: 0.6pt, upper(title))
  ]
  v(2pt)
}

#let basics = data.at("basics", default: (:))
#align(left)[
  #grid(
    columns: (1fr, auto),
    align: (bottom, bottom),
    [
      #text(size: (font_size + 8) * 1pt, weight: "bold")[#basics.at("name", default: "Developer")]
      #if basics.at("label", default: "") != "" {
        [  #text(size: font_size * 1pt, fill: rgb("#444444"))[· #basics.at("label")]]
      }
    ],
    [#text(size: (font_size - 1) * 1pt)[#basics.at("location", default: "")]]
  )
  #v(-4pt)
  #let links = ()
  #if basics.at("email", default: "") != "" { links.push(basics.at("email")) }
  #if basics.at("phone", default: "") != "" { links.push(basics.at("phone")) }
  #if basics.at("github", default: "") != "" { links.push("github.com/" + basics.at("github").replace("https://github.com/", "").trim("/")) }
  #if basics.at("linkedin", default: "") != "" { links.push("linkedin.com/in/" + basics.at("linkedin").replace("https://linkedin.com/in/", "").replace("https://www.linkedin.com/in/", "").trim("/")) }
  #if basics.at("url", default: "") != "" { links.push(basics.at("url").replace("https://", "")) }
  #text(size: (font_size - 0.9) * 1pt, fill: rgb("#333333"))[#links.join("  •  ")]
]

#if basics.at("summary", default: "") != "" {
  v(2pt)
  text(size: (font_size - 0.4) * 1pt)[#basics.at("summary")]
}

#let work = data.at("work", default: ())
#if work.len() > 0 {
  section_heading("Experience")
  for job in work {
    grid(
      columns: (1fr, auto),
      [*#job.at("position", default: "")* · #job.at("company", default: "")],
      [#job.at("startDate", default: "") -- #job.at("endDate", default: "Present")],
    )
    let highlights = job.at("highlights", default: ())
    if highlights.len() > 0 {
      v(-2pt)
      set list(indent: 6pt, body-indent: 4pt, spacing: 2pt)
      for h in highlights {
        let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
        if txt != "" { [- #txt] }
      }
    }
    v(item_gap * 1pt)
  }
}

#let projects = data.at("projects", default: ()).filter(p => p.at("visible", default: true))
#if projects.len() > 0 {
  section_heading("Open Source & Projects")
  for proj in projects {
    let stack = proj.at("techStack", default: ())
    grid(
      columns: (1fr, auto),
      [*#proj.at("name", default: "")* #if stack.len() > 0 { [(#stack.join(", "))] }],
      if proj.at("url", default: "") != "" { link(proj.at("url"))[#underline[Repo]] } else { [] },
    )
    let highlights = proj.at("highlights", default: ())
    if highlights.len() > 0 {
      v(-2pt)
      set list(indent: 6pt, body-indent: 4pt, spacing: 2pt)
      for h in highlights {
        let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
        if txt != "" { [- #txt] }
      }
    }
    v(item_gap * 1pt)
  }
}

#let skills = data.at("skills", default: ())
#if skills.len() > 0 {
  section_heading("Skills")
  for s in skills {
    let kw = s.at("keywords", default: ())
    if kw.len() > 0 {
      [*#s.at("category", default: "")*: #kw.join(", ") \ ]
    }
  }
}

#let education = data.at("education", default: ())
#if education.len() > 0 {
  section_heading("Education")
  for edu in education {
    grid(
      columns: (1fr, auto),
      [*#edu.at("institution", default: "")* — #edu.at("studyType", default: "") #if edu.at("area", default: "") != "" { "in " + edu.at("area") } #if edu.at("gpa", default: "") != "" { "(GPA: " + edu.at("gpa") + ")" }],
      [#edu.at("startDate", default: "") -- #edu.at("endDate", default: "")],
    )
  }
}
