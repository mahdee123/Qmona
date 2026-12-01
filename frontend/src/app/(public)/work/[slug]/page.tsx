import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContactDetails } from "@/components/sections/contact";
import { SectionShell } from "@/components/sections/shell";
import { SectionHeading } from "@/components/ui/section-heading";
import { ContactForm, type ContactInitial } from "@/features/inquiries/contact-form";
import { ProjectDetailView } from "@/features/projects/project-detail";
import { getFormOptions, getProject, getRelatedProjects, getSite } from "@/lib/api";
import { breadcrumbJsonLd, buildMetadata, JsonLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [site, project] = await Promise.all([getSite(), getProject(slug)]);
  if (!project) return { title: "Project not found" };
  return buildMetadata({
    site,
    title: project.meta_title || project.title,
    description: project.meta_description || project.summary,
    path: `/work/${slug}`,
    image: project.cover_image || project.thumbnail,
    type: "article",
    publishedTime: project.published_at,
  });
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const [project, related, site, options] = await Promise.all([getProject(slug), getRelatedProjects(slug), getSite(), getFormOptions()]);
  if (!project) notFound();
  // Contact form at the bottom (as on the reference), pre-filled with this project's context.
  const initial: ContactInitial = {
    project: project.slug,
    projectTitle: project.title,
    service: project.services[0]?.slug,
    industry: project.industries[0]?.slug,
    topic: options.options.inquiry_topic.find((t) => t.value === "new-project")?.value,
  };
  const contact = (
    <SectionShell id="contact">
      <div className="grid gap-10 desktop:grid-cols-2 desktop:gap-6">
        <div className="flex flex-col justify-between gap-10">
          <SectionHeading align="left" label="Contact" headline={"Get in\ntouch with us."} subheadline="Tell us about your idea and we will reply by email." />
          <ContactDetails profile={site.profile} />
        </div>
        <ContactForm options={options} initial={initial} privacyNotice={site.profile.privacy_notice} source={`/work/${slug}`} />
      </div>
    </SectionShell>
  );
  return (
    <>
      <ProjectDetailView project={project} related={related} contact={contact} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Work", path: "/work" }, { name: project.title, path: `/work/${slug}` }])} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: project.title,
          description: project.summary,
          url: absoluteUrl(`/work/${slug}`),
          creator: { "@type": "Organization", name: site.profile.agency_name },
          ...(project.published_at ? { datePublished: project.published_at } : {}),
          ...(project.cover_image ? { image: project.cover_image.url } : {}),
          ...(project.technologies.length ? { keywords: project.technologies.map((t) => t.name).join(", ") } : {}),
        }}
      />
    </>
  );
}
