
import { useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Heart,
  MapPin,
  Users,
  House,
  TreePine,
  Store,
  ShieldCheck,
  Handshake,
  Building2,
  Sprout,
  CalendarDays,
  Code2,
  Award,
  Vote,
} from "lucide-react";
import { Link } from "react-router-dom";

export default function AboutPage() {
  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>(
      "[data-about-reveal]",
    );

    document.documentElement.classList.add("has-about-reveal");

    if (!("IntersectionObserver" in window)) {
      elements.forEach((element) => {
        element.classList.add("is-visible");
      });

      return () => {
        document.documentElement.classList.remove("has-about-reveal");
      };
    }

    const observer = new IntersectionObserver(
      (entries, currentObserver) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            currentObserver.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.15,
        rootMargin: "0px 0px -55px 0px",
      },
    );

    elements.forEach((element) => observer.observe(element));

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("has-about-reveal");
    };
  }, []);

  return (
    <main className="overflow-hidden bg-[#f7f8f5] text-[#092b40]">

      {/* ==================================================
          CINEMATIC HERO
      ================================================== */}

      <section className="interior-hero about-hero about-cinematic-hero relative isolate flex min-h-[620px] items-end overflow-hidden bg-[#092b40]">

        <div className="interior-hero-image about-hero-image absolute inset-0">
          <img
            src="/images/Lourier_Park_Community_Center_Image006.jpg"
            alt="A view of the LourierPark neighbourhood"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="interior-hero-overlay absolute inset-0" />

        <div className="interior-hero-content container relative z-10 mx-auto w-full px-6 pb-24 pt-32 md:px-12 lg:px-20">

          <span className="eyebrow about-hero-kicker">
            GET TO KNOW US
          </span>

          <h1 className="about-hero-title">
            More than a place.
            <br />
            <em>A sense of belonging.</em>
          </h1>

          <p className="about-hero-description mt-6 max-w-xl">
            Discover the people, places and everyday experiences
            that give LourierPark its neighbourhood character.
          </p>

          <Link
            to="/neighbourhood"
            className="button button-gold about-hero-button mt-9 inline-flex items-center gap-4 transition-all duration-300 hover:-translate-y-1"
          >
            Explore our neighbourhood
            <ArrowUpRight size={17} />
          </Link>

        </div>

        <span className="interior-hero-index absolute bottom-7 right-6 z-10 md:right-12 lg:right-20">
          01 / ABOUT LOURIERPARK
        </span>

        <div className="about-hero-progress absolute bottom-0 left-0 z-20 h-[3px] w-full origin-left bg-[#eca02c]" />

      </section>

      {/* ==================================================
          INTRODUCTION
      ================================================== */}

      <section className="px-6 py-20 md:px-12 md:py-28 lg:px-20">

        <div className="mx-auto grid max-w-[1320px] gap-12 lg:grid-cols-2 lg:gap-24">

          <div data-about-reveal="left">

            <span className="eyebrow">
              OUR COMMUNITY
            </span>

            <h2 className="interior-heading mt-5 max-w-xl">
              Every neighbourhood has a story.
              <em> This is ours.</em>
            </h2>

            <div className="about-heading-line mt-8 h-[2px] w-16 bg-[#eca02c]" />

          </div>

          <div className="interior-copy" data-about-reveal="right">

            <p className="lead">
              Welcome to LourierPark, a residential neighbourhood
              in Bloemfontein, in the heart of the Free State.
            </p>

            <p className="mt-5">
              A neighbourhood is more than the streets, houses and
              buildings that make up its landscape. It is the people
              who live here, the familiar places they visit, the
              relationships they build and the experiences they
              share along the way.
            </p>

            <p className="mt-5">
              LourierPark is a place where everyday life unfolds.
              From families going about their routines to neighbours
              connecting with one another, every part of community
              life contributes to the character of the area.
            </p>

            <p className="mt-5">
              This platform celebrates that community. It brings
              together useful local information, neighbourhood
              stories, community updates and opportunities for
              residents to stay informed and involved.
            </p>

          </div>

        </div>

      </section>

      {/* ==================================================
          NEIGHBOURHOOD PROFILE
      ================================================== */}

      <section className="border-y border-[#092b40]/10 bg-white px-6 py-16 md:px-12 lg:px-20">

        <div className="mx-auto max-w-[1320px]">

          <div className="mb-12 max-w-2xl" data-about-reveal="up">

            <span className="eyebrow">
              GETTING TO KNOW THE AREA
            </span>

            <h2 className="interior-heading mt-5">
              A closer look at
              <em> LourierPark.</em>
            </h2>

            <p className="interior-copy mt-5">
              Get to know the neighbourhood through its location,
              residential surroundings and the places that form
              part of everyday community life.
            </p>

          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">

            {[
              {
                icon: MapPin,
                title: "Our location",
                description:
                  "Situated in Bloemfontein, Free State, forming part of the wider city and its surrounding communities.",
              },
              {
                icon: House,
                title: "Residential life",
                description:
                  "A neighbourhood environment shaped by homes, streets, households and the everyday routines of residents.",
              },
              {
                icon: TreePine,
                title: "Our surroundings",
                description:
                  "The local landscape, outdoor spaces and familiar surroundings contribute to the character of the area.",
              },
              {
                icon: Store,
                title: "Local activity",
                description:
                  "Local services, businesses and nearby amenities help support the needs of the community.",
              },
            ].map((item, index) => {
              const Icon = item.icon;

              return (
                <article
                  key={item.title}
                  className="group border border-[#092b40]/10 bg-[#f7f8f5] p-7 transition-all duration-500 hover:-translate-y-2 hover:border-[#277a43]/30 hover:shadow-lg"
                  data-about-reveal="card"
                  style={{ transitionDelay: `${index * 100}ms` }}
                >
                  <span className="mb-7 flex h-12 w-12 items-center justify-center bg-[#e9efea] text-[#277a43] transition-colors duration-300 group-hover:bg-[#277a43] group-hover:text-white">
                    <Icon size={21} />
                  </span>

                  <h3 className="mb-3 text-lg font-semibold">
                    {item.title}
                  </h3>

                  <p className="text-sm leading-7 text-slate-600">
                    {item.description}
                  </p>
                </article>
              );
            })}

          </div>

        </div>

      </section>

      {/* ==================================================
          OUR STORY
      ================================================== */}

      <section className="bg-[#e9efea] px-6 py-20 md:px-12 md:py-28 lg:px-20">

        <div className="mx-auto grid max-w-[1320px] items-center gap-14 lg:grid-cols-2 lg:gap-24">

          <div
            className="group relative about-story-visual"
            data-about-reveal="left"
          >

            <div className="relative aspect-[4/5] max-h-[650px] overflow-hidden">

              <img
                src="/images/adventures-in-the-hood.jpg"
                alt="Everyday life in the neighbourhood"
                loading="lazy"
                className="about-story-photo h-full w-full object-cover transition-transform duration-1000 group-hover:scale-105"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-[#092b40]/55 via-transparent to-transparent" />

              <span className="absolute bottom-6 left-6 text-[9px] font-bold tracking-[0.2em] text-white">
                THE PLACE WE CALL HOME
              </span>

            </div>

          </div>

          <div className="about-story-copy" data-about-reveal="right">

            <span className="eyebrow">
              OUR STORY
            </span>

            <h2 className="interior-heading mt-5">
              A neighbourhood shaped by
              <em> its people.</em>
            </h2>

            <div className="interior-copy mt-7">

              <p>
                The identity of a neighbourhood develops over time.
                It is shaped by the people who settle here, the homes
                they build, the places they establish and the
                experiences that become part of local life.
              </p>

              <p className="mt-5">
                Behind every street and familiar corner is a story.
                Some stories are connected to the early development
                of the area, while others are found in the everyday
                experiences of residents and families.
              </p>

              <p className="mt-5">
                Our story is an ongoing one. As the neighbourhood
                grows and changes, new experiences and memories
                become part of what makes LourierPark unique.
              </p>

            </div>

            <div
              className="mt-9 flex gap-4 border-l-2 border-[#eca02c] bg-white/60 p-6"
              data-about-reveal="up"
            >

              <span className="shrink-0 text-[#277a43]">
                <Heart size={22} />
              </span>

              <div>
                <h3 className="font-semibold">
                  Every resident is part of the story.
                </h3>

                <p className="mt-2 text-sm leading-7 text-slate-600">
                  Our neighbourhood is not defined by one person
                  or one place, but by the many people and
                  experiences that make it a community.
                </p>
              </div>

            </div>

          </div>

        </div>

      </section>

      {/* ==================================================
          LIFE IN THE NEIGHBOURHOOD
      ================================================== */}

      <section className="px-6 py-20 md:px-12 md:py-28 lg:px-20">

        <div className="mx-auto max-w-[1320px]">

          <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-24">

            <div data-about-reveal="left">

              <span className="eyebrow">
                EVERYDAY LIFE
              </span>

              <h2 className="interior-heading mt-5">
                The little things that make
                <em> a community.</em>
              </h2>

              <p className="interior-copy mt-6">
                A neighbourhood comes alive through the everyday
                moments that bring people and places together.
                It is found in familiar routines, shared spaces,
                local activity and the connections between neighbours.
              </p>

              <Link
                to="/neighbourhood"
                className="mt-8 inline-flex items-center gap-3 text-sm font-semibold text-[#277a43] transition-all hover:gap-5"
              >
                Discover the neighbourhood
                <ArrowUpRight size={17} />
              </Link>

            </div>

            <div className="grid gap-5 sm:grid-cols-2">

              {[
                {
                  icon: Users,
                  title: "People and families",
                  description:
                    "The residents, households and generations who contribute to the character of the neighbourhood.",
                },
                {
                  icon: Store,
                  title: "Local businesses",
                  description:
                    "Independent businesses, service providers and local entrepreneurs supporting everyday needs.",
                },
                {
                  icon: CalendarDays,
                  title: "Community activities",
                  description:
                    "Events, gatherings and opportunities for residents to meet, participate and connect.",
                },
                {
                  icon: Sprout,
                  title: "Neighbourhood spaces",
                  description:
                    "Outdoor surroundings, shared facilities and familiar places that form part of local life.",
                },
              ].map((item, index) => {
                const Icon = item.icon;

                return (
                  <article
                    key={item.title}
                    className="border border-[#092b40]/10 p-7 transition-all duration-500 hover:-translate-y-1 hover:border-[#277a43]/30 hover:shadow-lg"
                    data-about-reveal="card"
                    style={{ transitionDelay: `${index * 100}ms` }}
                  >

                    <span className="mb-5 flex h-12 w-12 items-center justify-center bg-[#e9efea] text-[#277a43]">
                      <Icon size={21} />
                    </span>

                    <h3 className="mb-3 font-semibold">
                      {item.title}
                    </h3>

                    <p className="text-sm leading-7 text-slate-600">
                      {item.description}
                    </p>

                  </article>
                );
              })}

            </div>

          </div>

        </div>

      </section>

      {/* ==================================================
          COMMUNITY VALUES
      ================================================== */}

      <section className="bg-[#092b40] px-6 py-20 text-white md:px-12 md:py-28 lg:px-20">

        <div className="mx-auto max-w-[1320px]">

          <div
            className="mx-auto mb-16 max-w-2xl text-center"
            data-about-reveal="up"
          >

            <span className="eyebrow">
              WHAT MAKES A COMMUNITY
            </span>

            <h2 className="interior-heading mt-5 text-white">
              More than neighbours.
              <em> A community.</em>
            </h2>

            <p className="mt-5 text-sm leading-7 text-white/65">
              A welcoming neighbourhood is built through shared
              values, mutual respect and a willingness to look
              out for one another.
            </p>

          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">

            {[
              {
                icon: Users,
                title: "People first",
                description:
                  "Recognising the residents, families and individuals who make our neighbourhood what it is.",
              },
              {
                icon: Heart,
                title: "Community spirit",
                description:
                  "Encouraging connection, participation and a sense of belonging among neighbours.",
              },
              {
                icon: ShieldCheck,
                title: "Safety and care",
                description:
                  "Promoting awareness, responsibility and cooperation in creating a safer environment.",
              },
              {
                icon: Handshake,
                title: "Working together",
                description:
                  "Building a stronger neighbourhood through shared responsibility and community involvement.",
              },
            ].map((item, index) => {
              const Icon = item.icon;

              return (
                <article
                  key={item.title}
                  className="group border border-white/15 bg-white/[0.04] p-7 transition-all duration-500 hover:-translate-y-2 hover:border-[#eca02c]/60 hover:bg-white/[0.08]"
                  data-about-reveal="card"
                  style={{ transitionDelay: `${index * 100}ms` }}
                >

                  <span className="mb-7 flex h-14 w-14 items-center justify-center bg-white/10 text-[#eca02c] transition-colors duration-300 group-hover:bg-[#eca02c] group-hover:text-[#092b40]">
                    <Icon size={23} />
                  </span>

                  <h3 className="mb-4 text-lg font-semibold">
                    {item.title}
                  </h3>

                  <p className="text-sm leading-7 text-white/65">
                    {item.description}
                  </p>

                  <span className="mt-8 block h-px w-10 bg-[#eca02c] transition-all duration-500 group-hover:w-full" />

                </article>
              );
            })}

          </div>

        </div>

      </section>


      {/* ==================================================
          THE PEOPLE BEHIND LOURIERPARK
      ================================================== */}

      <section className="bg-white px-6 py-20 md:px-12 md:py-28 lg:px-20">

        <div className="mx-auto max-w-[1320px]">

          {/* Section introduction */}

          <div
            className="mx-auto mb-16 max-w-2xl text-center"
            data-about-reveal="up"
          >

            <span className="eyebrow">
              THE PEOPLE BEHIND LOURIERPARK
            </span>

            <h2 className="interior-heading mt-5">
              Leadership, vision
              <em> and community.</em>
            </h2>

            <p className="interior-copy mt-5">
              A neighbourhood grows stronger when people take
              responsibility, contribute their skills and work
              towards a shared vision. Get to know the people
              connected to LourierPark and its community platform.
            </p>

          </div>

          {/* Profile cards */}

          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">

            {/* WARD COUNCILLOR */}

            <article
              className="group overflow-hidden border border-[#092b40]/10 bg-[#f7f8f5] transition-all duration-500 hover:-translate-y-2 hover:shadow-xl"
              data-about-reveal="card"
            >

              <div className="relative h-[340px] overflow-hidden bg-[#e9efea]">

                <img
                  src="/images/LP-stock-img.png"
                  alt="Placeholder portrait for the LourierPark ward councillor"
                  loading="lazy"
                  className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-[#092b40]/80 via-transparent to-transparent" />

                <div className="absolute bottom-5 left-6">

                  <span className="inline-flex items-center gap-2 bg-white/15 px-3 py-2 text-[9px] font-bold tracking-[0.16em] text-white backdrop-blur-md">
                    <Award size={13} />
                    ELECTED REPRESENTATIVE
                  </span>

                </div>

              </div>

              <div className="p-7">

                <span className="eyebrow">
                  MUNICIPAL REPRESENTATION
                </span>

                <h3 className="mt-3 font-serif text-2xl text-[#092b40]">
                  Ward Councillor
                </h3>

                <p className="mt-4 text-sm leading-7 text-slate-600">
                  The ward councillor represents the community
                  within the local municipality, bringing residents'
                  concerns, needs and priorities to the attention
                  of municipal structures.
                </p>

                <div className="mt-6 border-t border-[#092b40]/10 pt-5">

                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#277a43]">
                    <Vote size={15} />
                    Elected by eligible voters
                  </span>

                  <p className="mt-3 text-xs leading-6 text-slate-500">
                    The councillor's name, photograph and profile
                    will be updated with verified information about
                    the elected representative for the relevant ward.
                  </p>

                </div>

              </div>

            </article>

           
{/* WEBSITE DEVELOPER */}

<article
  className="group overflow-hidden border border-[#092b40]/10 bg-[#f7f8f5] transition-all duration-500 hover:-translate-y-2 hover:shadow-xl"
  data-about-reveal="card"
>
  {/* Developer portrait */}

  <div className="relative h-[340px] overflow-hidden bg-[#e9efea]">

    <img
      src="/images/Me.jpg"
      alt="LourierPark website developer"
      loading="lazy"
      className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
    />

    <div className="absolute inset-0 bg-gradient-to-t from-[#092b40]/85 via-transparent to-transparent" />

    <div className="absolute bottom-5 left-6">
      <span className="inline-flex items-center gap-2 bg-white/15 px-3 py-2 text-[9px] font-bold tracking-[0.16em] text-white backdrop-blur-md">
        <Code2 size={13} />
        PLATFORM CREATOR
      </span>
    </div>

  </div>

  {/* Developer information */}

  <div className="p-7">

    <span className="eyebrow">
      SOFTWARE ENGINEERING & TECHNOLOGY
    </span>

    <h3 className="mt-3 font-serif text-2xl text-[#092b40]">
     IT · Software Engineer
    </h3>

    <p className="mt-2 text-xs font-semibold tracking-wide text-[#277a43]">
      Cloud Computing · DevOps · Software Development
    </p>

    <p className="mt-5 text-sm leading-7 text-slate-600">
      The developer behind the LourierPark Community Platform.
      A Software Engineering student passionate about building
      reliable, secure and accessible digital solutions that
      address real-world needs.
    </p>

    <p className="mt-4 text-sm leading-7 text-slate-600">
      With a growing foundation in full-stack software development,
      Microsoft Azure and DevOps engineering, the focus extends
      beyond writing code to designing, deploying and maintaining
      dependable applications.
    </p>

    {/* Technical focus */}

    <div className="mt-6 border-t border-[#092b40]/10 pt-5">

      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#277a43]">
        <Code2 size={15} />
        Technical Focus
      </span>

      <div className="mt-4 flex flex-wrap gap-2">
        {[
          "Software Engineering",
          "Microsoft Azure",
          "DevOps & CI/CD",
          "GitHub Actions",
          "Cloud Development",
          "Application Security",
        ].map((skill) => (
          <span
            key={skill}
            className="border border-[#092b40]/10 bg-white px-3 py-2 text-[10px] font-medium text-slate-600"
          >
            {skill}
          </span>
        ))}
      </div>

    </div>

    {/* Commitment */}

    <div className="mt-6 border-l-2 border-[#eca02c] bg-[#e9efea] p-5">

      <h4 className="text-sm font-semibold text-[#092b40]">
        A commitment to the community
      </h4>

      <p className="mt-2 text-xs leading-6 text-slate-600">
        This initiative reflects a commitment to applying
        engineering knowledge responsibly, maintaining a
        dependable digital resource and continuously improving
        the technology that helps connect the LourierPark community.
      </p>

    </div>

  </div>

</article>


            {/* COMMUNITY LEADER */}

            <article
              className="group overflow-hidden border border-[#092b40]/10 bg-[#f7f8f5] transition-all duration-500 hover:-translate-y-2 hover:shadow-xl"
              data-about-reveal="card"
            >

              <div className="relative h-[340px] overflow-hidden bg-[#e9efea]">

                <img
                  src="/images/LP-stock-img.png"
                  alt="Placeholder portrait for a future community leader"
                  loading="lazy"
                  className="h-full w-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-[#092b40]/80 via-transparent to-transparent" />

                <div className="absolute bottom-5 left-6">

                  <span className="inline-flex items-center gap-2 bg-[#eca02c] px-3 py-2 text-[9px] font-bold tracking-[0.16em] text-[#092b40]">
                    <Users size={13} />
                    RESIDENT-SELECTED
                  </span>

                </div>

              </div>

              <div className="p-7">

                <span className="eyebrow">
                  COMMUNITY REPRESENTATION
                </span>

                <h3 className="mt-3 font-serif text-2xl text-[#092b40]">
                  Community Leader
                </h3>

                <p className="mt-4 text-sm leading-7 text-slate-600">
                  A community representative who helps bring
                  residents together, encourages participation
                  and provides a voice for local interests
                  and neighbourhood initiatives.
                </p>

                <div className="mt-6 border-t border-[#092b40]/10 pt-5">

                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#b77913]">
                    <Vote size={15} />
                    To be chosen by residents
                  </span>

                  <p className="mt-3 text-xs leading-6 text-slate-500">
                    This position is intentionally left open.
                    LourierPark residents must have the opportunity
                    to nominate and select the person they believe
                    should represent their community.
                  </p>

                </div>

              </div>

            </article>

          </div>

          {/* Community choice notice */}

          <div
            className="mt-12 flex flex-col gap-5 border border-[#eca02c]/40 bg-[#f7f8f5] p-7 md:flex-row md:items-center md:justify-between md:p-9"
            data-about-reveal="up"
          >

            <div className="flex gap-4">

              <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-[#eca02c]/15 text-[#a86c12]">
                <Users size={22} />
              </span>

              <div>

                <h3 className="font-serif text-xl text-[#092b40]">
                  Community leadership starts with the people.
                </h3>

                <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">
                  No individual should be presented as LourierPark's
                  community leader without the residents having
                  an opportunity to decide who represents them.
                  The community leader profile will be completed
                  following a resident-led selection process.
                </p>

              </div>

            </div>

            <span className="shrink-0 text-xs font-bold uppercase tracking-[0.14em] text-[#a86c12]">
              Your community. Your choice.
            </span>

          </div>

        </div>

      </section>


      {/* ==================================================
          A CONNECTED COMMUNITY
      ================================================== */}

      <section className="px-6 py-20 md:px-12 md:py-28 lg:px-20">

        <div className="mx-auto grid max-w-[1320px] items-center gap-14 lg:grid-cols-2 lg:gap-24">

          <div data-about-reveal="left">

            <span className="eyebrow">
              STAY CONNECTED
            </span>

            <h2 className="interior-heading mt-5">
              A place for the community,
              <em> by the community.</em>
            </h2>

            <div className="interior-copy mt-7">

              <p>
                Staying informed and connected helps residents
                make the most of the place they call home.
                Access to relevant local information makes it
                easier to discover what is happening around you.
              </p>

              <p className="mt-5">
                The LourierPark community platform brings together
                neighbourhood information in one accessible place.
                It is designed to make it easier to discover local
                businesses, explore community spaces, follow news
                and announcements, and find upcoming events.
              </p>

              <p className="mt-5">
                Residents can also contribute ideas and information
                to help the platform reflect the community it serves.
                Submissions are reviewed before publication to help
                maintain a useful and reliable source of information.
              </p>

            </div>

          </div>

          <div
            className="relative overflow-hidden bg-[#e9efea] p-8 md:p-12"
            data-about-reveal="right"
          >

            <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full border border-[#277a43]/15" />

            <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full border border-[#277a43]/15" />

            <div className="relative">

              <span className="mb-8 flex h-14 w-14 items-center justify-center bg-[#277a43] text-white">
                <Building2 size={24} />
              </span>

              <span className="eyebrow">
                THE LOURIERPARK PLATFORM
              </span>

              <h3 className="mt-5 font-serif text-3xl leading-tight text-[#092b40] md:text-4xl">
                Everything happening around your neighbourhood.
              </h3>

              <p className="mt-5 text-sm leading-7 text-slate-600">
                Explore the different parts of community life
                through one central neighbourhood resource.
              </p>

              <div className="mt-9 space-y-4 border-t border-[#092b40]/10 pt-7">

                {[
                  "Community news and announcements",
                  "Local businesses and services",
                  "Events and community activities",
                  "Neighbourhood information and maps",
                  "Safety and community updates",
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-3 text-sm text-[#092b40]"
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#277a43]" />
                    {item}
                  </div>
                ))}

              </div>

              <Link
                to="/"
                className="mt-9 inline-flex items-center gap-3 text-sm font-semibold text-[#277a43] transition-all hover:gap-5"
              >
                Explore the platform
                <ArrowUpRight size={17} />
              </Link>

            </div>

          </div>

        </div>

      </section>

      {/* ==================================================
          FINAL COMMUNITY CTA
      ================================================== */}

      <section className="about-final-cta relative overflow-hidden bg-[#092b40] px-6 py-20 text-white md:px-12 md:py-24 lg:px-20">

        <div className="about-cta-orbit about-cta-orbit-one pointer-events-none absolute -right-10 -top-24" />

        <div className="about-cta-orbit about-cta-orbit-two pointer-events-none absolute -right-10 -top-24" />

        <div className="pointer-events-none absolute -right-10 -top-24 font-serif text-[300px] leading-none text-white/[0.035]">
          L.
        </div>

        <div
          className="relative mx-auto flex max-w-[1320px] flex-col justify-between gap-10 md:flex-row md:items-center"
          data-about-reveal="up"
        >

          <div>

            <span className="eyebrow">
              OUR NEIGHBOURHOOD, OUR HOME
            </span>

            <h2 className="mt-5">
              Discover the place
              <br />
              <em>we call home.</em>
            </h2>

            <p className="mt-5 max-w-lg text-sm leading-7 text-white/65">
              Explore LourierPark, discover local places and
              become part of the community around you.
            </p>

          </div>

          <Link
            to="/neighbourhood"
            className="button button-gold about-cta-button inline-flex shrink-0 items-center gap-4 transition-all duration-300 hover:-translate-y-1"
          >
            Explore LourierPark
            <ArrowRight size={17} />
          </Link>

        </div>

      </section>

    </main>
  );
}
