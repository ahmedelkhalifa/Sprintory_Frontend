import { Fragment, useMemo } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Link, Typography } from "@mui/material";
import { parseMarkdown, taskLinksFromSources } from "../../utils/markdown";
import { sourceLink } from "../../utils/insight";

// an answer or a summary as React elements, built from parseMarkdown's tree: never HTML, so anything the model wrote
// that looks like a tag stays text. Task keys link only to the TASK `sources` the backend attached (PMP-199 §14.5)
const Inline = ({ nodes }) =>
  nodes.map((node, index) => {
    switch (node.type) {
      case "bold":
        return (
          <Box component="strong" key={index} sx={{ fontWeight: 600 }}>
            <Inline nodes={node.children} />
          </Box>
        );
      case "italic":
        return (
          <em key={index}>
            <Inline nodes={node.children} />
          </em>
        );
      case "code":
        return (
          <Box
            component="code"
            key={index}
            sx={{ fontFamily: "monospace", fontSize: "0.9em", px: 0.5, borderRadius: 1, bgcolor: "action.hover" }}
          >
            {node.text}
          </Box>
        );
      case "link":
        return node.external ? (
          <Link key={index} href={node.href} target="_blank" rel="noopener noreferrer" underline="hover">
            <Inline nodes={node.children} />
          </Link>
        ) : (
          <Link key={index} component={RouterLink} to={node.href} underline="hover">
            <Inline nodes={node.children} />
          </Link>
        );
      default:
        return <Fragment key={index}>{node.text}</Fragment>;
    }
  });

const MarkdownText = ({ text, sources, variant = "body2", sx }) => {
  const blocks = useMemo(
    () => parseMarkdown(text, { taskLinks: taskLinksFromSources(sources, sourceLink) }),
    [text, sources],
  );
  return (
    <Box sx={{ overflowWrap: "anywhere", "& > :first-of-type": { mt: 0 }, "& > :last-child": { mb: 0 }, ...sx }}>
      {blocks.map((block, index) =>
        block.type === "paragraph" ? (
          <Typography key={index} variant={variant} component="p" sx={{ my: 1, whiteSpace: "pre-line" }}>
            <Inline nodes={block.children} />
          </Typography>
        ) : (
          <Box
            key={index}
            component={block.ordered ? "ol" : "ul"}
            start={block.ordered && block.start !== 1 ? block.start : undefined}
            sx={{ my: 1, pl: 3 }}
          >
            {block.items.map((item, i) => (
              <Typography key={i} component="li" variant={variant} sx={{ my: 0.25 }}>
                <Inline nodes={item} />
              </Typography>
            ))}
          </Box>
        ),
      )}
    </Box>
  );
};

export default MarkdownText;
