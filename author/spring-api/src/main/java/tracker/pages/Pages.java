package tracker.pages;

import java.io.IOException;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

/** Собранный трекер, который отдаёт сам Spring. Договор — в README.md, «Страницы». */
@Configuration
class Pages implements WebMvcConfigurer {
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**").addResourceLocations("classpath:/static/").resourceChain(true).addResolver(new PathResourceResolver() {
            /** /issues/ISS-032 знает только маршрутизатор Angular. Файла и адреса API, которых нет, это не касается: там нужен честный 404. */
            @Override
            protected Resource getResource(String path, Resource location) throws IOException {
                Resource file = super.getResource(path, location);
                return file != null || path.startsWith("api/") || path.contains(".") ? file : super.getResource("index.html", location);
            }
        });
    }
}
