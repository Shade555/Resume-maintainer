// Compact Tech — High-Density Senior/Full-Stack ATS Typst Template for CommitCV

#let data = json("resume.json")
#let font_size = float(sys.inputs.at("fontSize", default: "9.5"))
#let margin_v = float(sys.inputs.at("marginV", default: "0.38"))
#let margin_h = float(sys.inputs.at("marginH", default: "0.42"))
#let section_gap = float(sys.inputs.at("sectionGap", default: "5.5"))
#let item_gap = float(sys.inputs.at("itemGap", default: "3"))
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

#if basics.at("summary", default: "") != "" or show_empty {
  section_heading("Professional Summary")
  if basics.at("summary", default: "") != "" {
    text(size: (font_size - 0.3) * 1pt)[#basics.at("summary")]
  } else {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Add summary in Studio -> Basics.]
  }
}

#let education = data.at("education", default: ())
#if education.len() > 0 or show_empty {
  section_heading("Education")
  if education.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Import LinkedIn PDF/ZIP or add Education in Studio -> Edu.]
  } else {
    for edu in education {
      grid(
        columns: (1fr, auto),
        [*#edu.at("institution", default: "")* — #edu.at("studyType", default: "") #if edu.at("area", default: "") != "" { "in " + edu.at("area") } #if edu.at("gpa", default: "") != "" { "(GPA: " + edu.at("gpa") + ")" }],
        [#edu.at("startDate", default: "") -- #edu.at("endDate", default: "")],
      )
    }
  }
}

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
}

#let projects = data.at("projects", default: ()).filter(p => p.at("visible", default: true))
#if projects.len() > 0 or show_empty {
  section_heading("Open Source & Projects")
  if projects.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Sync GitHub or add projects in Studio -> Projects.]
    v(item_gap * 1pt)
  } else {
    for proj in projects {
      let sub = proj.at("subtitle", default: "")
      let title_str = if sub != none and sub != "" { proj.at("name", default: "") + ", " + sub } else { proj.at("name", default: "") }
      let stack = proj.at("techStack", default: ())
      grid(
        columns: (1fr, auto),
        [*#title_str* #if stack.len() > 0 { [(#stack.join(", "))] }],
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
}

#let leadership = data.at("leadership", default: ())
#if leadership.len() > 0 or show_empty {
  section_heading("Leadership & Activities")
  if leadership.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Add leadership & activities in Studio -> Lead.]
  } else {
    for item in leadership {
      grid(
        columns: (1fr, auto),
        [*#item.at("role", default: "")*#if item.at("organization", default: "") != "" { ", " + item.at("organization") }],
        [#item.at("startDate", default: "")#if item.at("endDate", default: "") != "" { " -- " + item.at("endDate") }],
      )
      if item.at("description", default: "") != "" {
        text(size: (font_size - 0.5) * 1pt)[#item.at("description")]
        linebreak()
      }
    }
  }
}

#let skills = data.at("skills", default: ())
#if skills.len() > 0 or show_empty {
  section_heading("Technical Skills")
  if skills.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Add skills in Studio -> Skills.]
  } else {
    for s in skills {
      let kw = s.at("keywords", default: ())
      if kw.len() > 0 {
        [*#s.at("category", default: "")*: #kw.join(", ") \ ]
      }
    }
  }
}

#let achievements = data.at("achievements", default: ())
#if achievements.len() > 0 or show_empty {
  section_heading("Certifications")
  if achievements.len() == 0 {
    text(size: (font_size - 0.8) * 1pt, fill: rgb("#555555"), style: "italic")[Add certifications in Studio -> Certs.]
  } else {
    for a in achievements {
      [- *#a.at("title", default: "")*#if a.at("issuer", default: "") != "" { " (" + a.at("issuer") + ")" }]
    }
  }
}
