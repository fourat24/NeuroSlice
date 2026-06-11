FROM kong:3.7

# No extra packages needed — docker-entrypoint.sh uses only sed and sh,
# both of which are present in the base image.

# Copy the config template (not the final config — that is generated at runtime
# by docker-entrypoint.sh so secrets never have to be baked into the image).
COPY api-dashboard-tier/kong-gateway/kong.yml /etc/kong/kong.yml.template

# Kong base image runs as the non-root `kong` user; switch to root for the
# build step so we can write to /usr/local/bin, then restore kong for runtime.
# sed (without -i) reads from /tmp and writes to a DIFFERENT destination path,
# so no temp-file-in-same-dir permission issue.
# The two sed expressions strip:
#   1s/^\xef\xbb\xbf// — UTF-8 BOM that Windows PowerShell adds when saving UTF-8
#   s/\r//g            — Windows CRLF carriage returns
COPY api-dashboard-tier/kong-gateway/docker-entrypoint.sh /tmp/neuroslice-entrypoint.sh
USER root
RUN sed '1s/^\xef\xbb\xbf//; s/\r//g' /tmp/neuroslice-entrypoint.sh \
        > /usr/local/bin/neuroslice-entrypoint.sh \
    && chmod +x /usr/local/bin/neuroslice-entrypoint.sh
USER kong

ENTRYPOINT ["/usr/local/bin/neuroslice-entrypoint.sh"]
CMD ["kong", "docker-start"]
