// Minimal Mono — Clean Monospace-Accented ATS Typst Template for CommitCV

#let data = json("resume.json")
#let font_size = float(sys.inputs.at("fontSize", default: "9.8"))
#let margin_v = float(sys.inputs.at("marginV", default: "0.45"))
#let margin_h = float(sys.inputs.at("marginH", default: "0.5"))
#let section_gap = float(sys.inputs.at("sectionGap", default: "7"))
#let item_gap = float(sys.inputs.at("itemGap", default: "4"))
#let show_empty = data.at("meta", default: (:)).at("showEmptySections", default: true)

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

#if basics.at("summary", default: "") != "" or show_empty {
  section_heading("Professional Summary")
  if basics.at("summary", default: "") != "" {
    text(size: (font_size - 0.3) * 1pt, fill: rgb("#1f2937"))[#basics.at("summary")]
  } else {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#6b7280"), style: "italic")[Add a concise professional summary in Studio -> Basics.]
  }
}

#let education = data.at("education", default: ())
#if education.len() > 0 or show_empty {
  section_heading("Education")
  if education.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#6b7280"), style: "italic")[Import LinkedIn PDF/ZIP or add degree details in Studio -> Edu.]
    v(2pt)
  } else {
    for edu in education {
      grid(
        columns: (1fr, auto),
        [*#edu.at("institution", default: "")* — #edu.at("studyType", default: "") #if edu.at("area", default: "") != "" { "in " + edu.at("area") }],
        text(font: ("DejaVu Sans Mono", "Liberation Mono"), size: (font_size - 1.2) * 1pt, fill: rgb("#4b5563"))[#edu.at("startDate", default: "") -- #edu.at("endDate", default: "")],
      )
      v(2pt)
    }
  }
}

#let work = data.at("work", default: ())
#if work.len() > 0 or show_empty {
  section_heading("Experience")
  if work.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#6b7280"), style: "italic")[Import LinkedIn PDF/ZIP or add work experience in Studio -> Work.]
    v(item_gap * 1pt)
  } else {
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
}

#let projects = data.at("projects", default: ()).filter(p => p.at("visible", default: true))
#if projects.len() > 0 or show_empty {
  section_heading("Selected Engineering Projects")
  if projects.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#6b7280"), style: "italic")[Sync a GitHub profile or add projects in Studio -> Projects.]
    v(item_gap * 1pt)
  } else {
    for proj in projects {
      let sub = proj.at("subtitle", default: "")
      let title_str = if sub != none and sub != "" { proj.at("name", default: "") + ", " + sub } else { proj.at("name", default: "") }
      let stack = proj.at("techStack", default: ())
      let stack_str = if stack.len() > 0 { "  [" + stack.join(", ") + "]" } else { "" }
      grid(
        columns: (1fr, auto),
        [*#title_str*#text(font: ("DejaVu Sans Mono", "Liberation Mono"), size: (font_size - 1.4) * 1pt, fill: rgb("#4b5563"))[#stack_str]],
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
}

#let leadership = data.at("leadership", default: ())
#if leadership.len() > 0 or show_empty {
  section_heading("Leadership & Activities")
  if leadership.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#6b7280"), style: "italic")[Add leadership & activities in Studio -> Lead.]
    v(item_gap * 1pt)
  } else {
    for item in leadership {
      grid(
        columns: (1fr, auto),
        [*#item.at("role", default: "")*#if item.at("organization", default: "") != "" { " — " + item.at("organization") }],
        text(font: ("DejaVu Sans Mono", "Liberation Mono"), size: (font_size - 1.2) * 1pt, fill: rgb("#4b5563"))[#item.at("startDate", default: "")#if item.at("endDate", default: "") != "" { " -- " + item.at("endDate") }],
      )
      if item.at("description", default: "") != "" {
        text(size: (font_size - 0.6) * 1pt, fill: rgb("#374151"))[#item.at("description")]
        linebreak()
      }
    }
  }
}

#let skills = data.at("skills", default: ())
#if skills.len() > 0 or show_empty {
  section_heading("Technical Skills")
  if skills.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#6b7280"), style: "italic")[Add skills in Studio -> Skills.]
  } else {
    for s in skills {
      let kw = s.at("keywords", default: ())
      if kw.len() > 0 {
        [*#s.at("category", default: "Skills"):* #kw.join(" · ") \ ]
      }
    }
  }
}

#let achievements = data.at("achievements", default: ())
#if achievements.len() > 0 or show_empty {
  section_heading("Certifications")
  if achievements.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#6b7280"), style: "italic")[Add certifications & honors in Studio -> Certs.]
  } else {
    for a in achievements {
      [- *#a.at("title", default: "")*#if a.at("issuer", default: "") != "" { " (" + a.at("issuer") + ")" }]
    }
  }
}
