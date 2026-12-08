// Minimal Mono — Clean Monospace-Accented ATS Typst Template for CommitCV

#let data = json("resume.json")
#let font_size = float(sys.inputs.at("fontSize", default: "9.8"))
#let margin_v = float(sys.inputs.at("marginV", default: "0.45"))
#let margin_h = float(sys.inputs.at("marginH", default: "0.5"))
#let section_gap = float(sys.inputs.at("sectionGap", default: "7"))
#let item_gap = float(sys.inputs.at("itemGap", default: "4"))

#set page(
  paper: "us-letter",
  margin: (top: margin_v * 1in, bottom: margin_v * 1in, left: margin_h * 1in, right: margin_h * 1in),
)

#set text(
  font: ("Libertinus Serif", "New Computer Modern", "DejaVu Sans Mono"),
  size: font_size * 1pt,
  fill: rgb("#16181d"),
)

#set par(leading: 0.55em)

#let section_heading(title) = {
  v(section_gap * 1pt)
  text(
    font: ("DejaVu Sans Mono", "Liberation Mono"),
    size: (font_size - 0.5) * 1pt,
    weight: "bold",
    tracking: 1.2pt,
    fill: rgb("#374151"),
    upper(title),
  )
  v(-6pt)
  line(length: 100%, stroke: 0.5pt + rgb("#d1d5db"))
  v(3pt)
}

#let basics = data.at("basics", default: (:))
#grid(
  columns: (1fr, auto),
  align: (left, right),
  [
    #text(size: (font_size + 8.5) * 1pt, weight: "bold")[#basics.at("name", default: "Developer")]
    #if basics.at("label", default: "") != "" {
      linebreak()
      text(size: font_size * 1pt, fill: rgb("#4b5563"))[#basics.at("label")]
    }
  ],
  [
    #set text(font: ("DejaVu Sans Mono", "Liberation Mono"), size: (font_size - 1.4) * 1pt, fill: rgb("#374151"))
    #let lines = ()
    #if basics.at("email", default: "") != "" { lines.push(basics.at("email")) }
    #if basics.at("github", default: "") != "" { lines.push("github.com/" + basics.at("github").replace("https://github.com/", "").trim("/")) }
    #if basics.at("linkedin", default: "") != "" { lines.push("in/" + basics.at("linkedin").replace("https://linkedin.com/in/", "").replace("https://www.linkedin.com/in/", "").trim("/")) }
    #if basics.at("location", default: "") != "" { lines.push(basics.at("location")) }
    #lines.join("\n")
  ]
)

#if basics.at("summary", default: "") != "" {
  v(4pt)
  text(size: (font_size - 0.3) * 1pt, fill: rgb("#1f2937"))[#basics.at("summary")]
}

#let skills = data.at("skills", default: ())
#if skills.len() > 0 {
  section_heading("Core Stack")
  for s in skills {
    let kw = s.at("keywords", default: ())
    if kw.len() > 0 {
      [*#s.at("category", default: "Skills"):* #kw.join(" · ") \ ]
    }
  }
}

#let work = data.at("work", default: ())
#if work.len() > 0 {
  section_heading("Experience")
  for job in work {
    grid(
      columns: (1fr, auto),
      [*#job.at("position", default: "")* — #job.at("company", default: "")],
      text(font: ("DejaVu Sans Mono", "Liberation Mono"), size: (font_size - 1.2) * 1pt, fill: rgb("#4b5563"))[#job.at("startDate", default: "") -- #job.at("endDate", default: "Present")],
    )
    let highlights = job.at("highlights", default: ())
    if highlights.len() > 0 {
      v(-1pt)
      set list(indent: 6pt, body-indent: 5pt, spacing: 2.5pt)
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
  section_heading("Selected Engineering Projects")
  for proj in projects {
    let stack = proj.at("techStack", default: ())
    let stack_str = if stack.len() > 0 { "  [" + stack.join(", ") + "]" } else { "" }
    grid(
      columns: (1fr, auto),
      [*#proj.at("name", default: "")*#text(font: ("DejaVu Sans Mono", "Liberation Mono"), size: (font_size - 1.4) * 1pt, fill: rgb("#4b5563"))[#stack_str]],
      if proj.at("url", default: "") != "" { link(proj.at("url"))[#text(size: (font_size - 1.2) * 1pt)[Source]] } else { [] },
    )
    let highlights = proj.at("highlights", default: ())
    if highlights.len() > 0 {
      v(-1pt)
      set list(indent: 6pt, body-indent: 5pt, spacing: 2.5pt)
      for h in highlights {
        let txt = if type(h) == dictionary { h.at("text", default: "") } else { str(h) }
        if txt != "" { [- #txt] }
      }
    }
    v(item_gap * 1pt)
  }
}

#let education = data.at("education", default: ())
#if education.len() > 0 {
  section_heading("Education")
  for edu in education {
    grid(
      columns: (1fr, auto),
      [*#edu.at("institution", default: "")* — #edu.at("studyType", default: "") #if edu.at("area", default: "") != "" { "in " + edu.at("area") }],
      text(font: ("DejaVu Sans Mono", "Liberation Mono"), size: (font_size - 1.2) * 1pt, fill: rgb("#4b5563"))[#edu.at("startDate", default: "") -- #edu.at("endDate", default: "")],
    )
    v(2pt)
  }
}
